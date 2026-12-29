---
name: Next.js Gym Tracker (GymNote+ Clean Studio)
overview: Convert the Streamlit gym tracker into the Next.js 16 app in `gymtracker/` with a GymNote+ Clean Studio UI (Light + Deep-Navy toggle), persist workouts, saved plans, and recommendation history in a new Neon Postgres project, and reimplement bug-fixed parsing, analytics, and ML recommenders in TypeScript.
todos:
  - id: phase-1-neon-drizzle
    content: "Phase 1: Create Neon gymtracker project, add Drizzle schema (workouts, saved_workout_plans, recommendation_history), run migrations, seed workouts.csv, and wire cached queries + Server Actions"
    status: completed
  - id: phase-2-data-analytics
    content: "Phase 2: Port & fix sets/reps/weight parser, Quick Note parser, muscle expansion, and analytics engine in TypeScript with unit tests"
    status: completed
  - id: phase-3-shell-workouts-dashboard
    content: "Phase 3: Build GymNote+ Clean Studio shell (Light/Deep-Navy toggle + pill nav), welcome page, workouts (Quick Note + Structured Form + edit/delete + CSV export), and dashboard (goal ring, radar, muscle body SVG, heatmap)"
    status: completed
  - id: phase-4-analytics-pages
    content: "Phase 4: Implement exercises (1M-All & PR/1RM/Volume/Reps violet chart), progress tracking, and insights pages"
    status: completed
  - id: phase-5-recommendations
    content: "Phase 5: Port & fix ML and complete-workout recommenders to TypeScript with unit tests and build persisted AI Coach page (saved plans + recommendation history)"
    status: completed
  - id: phase-6-docs-verify
    content: "Phase 6: Update gymtracker README, run lint/tests/production build, and verify all 7 routes in both Light and Deep-Navy modes in the browser"
    status: pending
isProject: false
---

# GymNote+ Clean Studio — Next.js Gym Tracker Plan

Convert the Streamlit gym tracker into the Next.js 16 App Router application in [`gymtracker/`](gymtracker/), backed by a new Neon Postgres project named `gymtracker` in the personal org (`org-fragrant-paper-94695854`). Leave the Streamlit files in place for reference during the conversion.

The current Next app is the `create-next-app` starter (`next@16.5.3`, App Router, Tailwind `4.3.3` with `@tailwindcss/turbopack`, `cacheComponents: true`). Follow the installed Next.js 16 docs in `gymtracker/node_modules/next/dist/docs/` while implementing.

This is a conversion plus GymNote+ UI, not a pixel-faithful Streamlit clone. After the parser fixes, dashboard volume and related metrics will differ from current Streamlit output; that change is intended.

## Architecture

```mermaid
flowchart LR
  Browser[Browser] --> Pages[AppRouterPages]
  Pages --> RSC[ServerComponents]
  Pages --> Actions[ServerActions]
  RSC --> Queries[CachedQueries]
  Actions --> DB[DrizzleORM]
  Queries --> DB
  DB --> Neon[NeonPostgres]
  RSC --> Analytics[TypeScriptAnalytics]
  RSC --> Recs[TypeScriptRecommenders]
```

- **Next.js 16 Cache Components**: Cached DB reads use `'use cache'` + `cacheTag('workouts' | 'saved-plans' | 'recommendation-history')`; Server Actions validate with Zod and call `updateTag(...)` for immediate read-your-own-writes. Dynamic/streamed sections wrap in `<Suspense>`. Cached queries must not read `localStorage` or wall-clock “today.”
- **Persistence**: Workouts, saved workout plans, and recommendation history are all persisted in Neon Postgres.
- **Design System — GymNote+ Clean Studio**:
  - **Light-first** (`#F5F5F7` canvas, `#FFFFFF` `rounded-3xl` cards, `#E5E7EB` borders) with a **Deep-Navy Dark Mode toggle** (`#0E131F` canvas, `#171E2E` cards, `#26324A` borders, persisted in `localStorage`).
  - **Accents**: Warm tangerine orange (`#F97316`) for primary actions, weekly goal ring, radar fill, and volume heatmap; soft violet (`#8B5CF6`) for progression area charts; emerald (`#10B981`) for positive deltas & PR badges; amber/rose for RPE/fatigue warnings.
  - **Typography**: `Geist` + `Geist Mono` with `tabular-nums` for weights, volume, and RPE.
  - **Navigation**: Clean top header (`gymnote+` mark, Light/Deep-Navy toggle, orange `+` quick-log button) + floating pill navigation bar for all 7 routes. On small screens the pill bar scrolls horizontally and stays reachable above the home indicator.

## Locked defaults

These defaults close the GymNote+ gaps so implementation does not have to invent product rules.

### Parser

- Treat `3xfailure` as 3 failure sets with 0 reps and 0 weight. Detect `failure` **before** splitting on `x`.
- **3-part** `AxBxC`: `A` sets, `B` reps, `C` weight. `/leg` is stripped from the reps token (`3x10/legx25lb` = 3 sets, 10 reps, 25 lb).
- **2-part** `AxB`: 1 set, `A` reps, `B` weight (`10x45lb/side`, `5x50lb`, `3x70lb`).
- Weight is the first number in the weight token. `/side` and `each side` keep that written load (`45lb/side` = 45, not 90).
- `BW` / bodyweight is weight `0`. Volume stays 0 for bodyweight, failure, and `Rest Day` (`0`).
- Store the original `sets_reps_weight` string. Parsing is used for metrics only.

### Quick Note

- One exercise per non-empty line. Blank lines are ignored.
- Shared session date defaults to the latest workout date in the database, with a date picker override. RPE defaults to 8 and can be set once for the batch or per line as `RPE 8` / `@8`.
- Accept either GymNote+ prose or the existing sets string:
  - `Incline Barbell Bench 140lbs - 10, 10, 8` → exercise `Incline Barbell Bench`, stored as `1x10x140lb; 1x10x140lb; 1x8x140lb`
  - `Bench Press 3x10x135lb` → stored as `3x10x135lb`
  - `Pull Ups 3xfailure`
- Muscle group: reuse the most recent logged muscle group for a case-insensitive exact exercise-name match. If there is no match, the preview marks the line unresolved and the user must pick a muscle group before save.
- Live parse preview shows exercise, inferred or required muscle group, stored sets string, and parsed volume. Save uses `addWorkoutsBatch` and is blocked while any line is unresolved.

### Weekly goal, streak, and analytics clock

- Weekly goal is **4 distinct workout days** in the ISO week that contains the latest workout date. `Rest Day` / `Recovery` does not count as a workout day.
- Streak is consecutive ISO weeks, walking backward from that same week, in which the 4-day goal was met. The current week counts only if the goal is already met.
- All “recent,” undertrained, recovery, and 7-day windows are anchored to the latest workout date, not the machine clock.

### Muscle recovery SVG

- Ship a simplified original front/back silhouette in `gymtracker/components/muscle-body.tsx`. No third-party GymNote+ asset is required.
- Color grouped regions only: Chest, Back, Shoulders, Arms, Legs. Recovery/rest days do not paint a muscle.
- Status from days since last trained, relative to the latest workout date, plus recent RPE: **ready** (never trained or ≥3 days), **recovering** (1–2 days, or last session RPE ≥ 8.5), **trained today** (0 days).
- Clicking a region filters the dashboard recent-workouts table to that grouped muscle. A second click clears the filter.

### Theme hydration

- Persist `light` | `navy` in `localStorage` under `gymnote-theme`.
- Apply the theme class on `<html>` with a blocking inline script in the root layout before paint. Default is Light when no stored value exists.

### Recommendation history

- Generating recommendations does **not** auto-write history.
- **Save to History** persists the current result. The page lists saved rows with view and delete.

---

## Phase 1: Neon Postgres, Drizzle Schema, Migrations & Seed

1. Provision Neon Postgres project `gymtracker` in `org-fragrant-paper-94695854` and write `DATABASE_URL` to `gymtracker/.env.local` (gitignored).
2. Install `drizzle-orm`, `@neondatabase/serverless`, `zod`, and dev deps `drizzle-kit`, `dotenv`, `tsx` in `gymtracker/`. Add npm scripts: `db:migrate`, `db:seed`, `test`.
3. Define Drizzle schema in `gymtracker/db/schema.ts` and client in `gymtracker/db/index.ts`:
   - `workouts`: `id` (serial PK), `date` (date), `exercise` (text), `sets_reps_weight` (text, preserves original string e.g. `3x10x135lb; 2x8x155lb`), `rpe` (real, `0–10` to support `Rest Day`), `muscle_group` (text), `created_at` (timestamptz).
   - `saved_workout_plans`: `id` (serial PK), `title` (text), `workout_type` (text), `duration_minutes` (integer), `estimated_duration` (integer), `total_volume` (real), `exercises` (jsonb), `tips` (jsonb), `created_at` (timestamptz).
   - `recommendation_history`: `id` (serial PK), `recommendation_type` (text), `count` (integer), `recommendations` (jsonb), `reasoning` (text), `created_at` (timestamptz).
4. Configure `gymtracker/drizzle.config.ts`, generate migrations, run them immediately against Neon, and verify all 3 tables in Postgres.
5. Add idempotent `gymtracker/db/seed.ts` importing all **86 raw rows** from [`../workouts.csv`](workouts.csv). Do not expand compound muscle groups at seed time. Skip if `workouts` is non-empty unless `--reset` is passed.
6. Add cached read layer `gymtracker/lib/queries.ts` (`'use cache'` + `cacheTag(...)`) and Server Actions `gymtracker/app/actions.ts` (`addWorkout`, `addWorkoutsBatch`, `updateWorkout`, `deleteWorkout`, `saveWorkoutPlan`, `deleteWorkoutPlan`, `saveRecommendationHistory`, `deleteRecommendationHistory`) with Zod + `updateTag(...)`.

**Verification**: All 3 tables verified in Neon, 86 rows seeded, re-running seed without `--reset` is a safe no-op.

---

## Phase 2: Bug-Fixed Parser, Quick Note Parser & Analytics Engine

- Port [`config.py`](config.py) to `gymtracker/lib/constants.ts`, including weekly goal `4`.
- Port & fix [`utils/data_processing.py`](utils/data_processing.py) in `gymtracker/lib/data-processing.ts` using the locked parser defaults above.
- Implement the locked Quick Note parser in `gymtracker/lib/quick-note.ts`.
- Expand compound muscle groups (`Back/Biceps`, `Posterior Chain (Glutes/Hamstrings/Back)`) and map detailed → grouped muscle groups at analytics time, matching Streamlit.
- Compute total volume, avg weight, total reps, max weight/reps, and estimated 1RM (Epley).
- Build `gymtracker/lib/analytics.ts` using the locked analytics clock: weekly goal & streak, muscle recovery status, radar distribution (grouped & detailed), calendar volume heatmap, imbalance alerts, top 5 & undertrained exercises, set/rep PRs, weekly volume & RPE, intensity zones, and consecutive high-RPE fatigue warnings.
- Add unit tests in `gymtracker/lib/__tests__/data-processing.test.ts` that read `../workouts.csv` and cover the 15 currently dropped rows, failure sets, `/leg`, `BW`, `Rest Day`, Quick Note examples, and analytics outputs. Run with `npm test` (`tsx --test`).

**Verification**: Unit tests pass against `workouts.csv`. Every current CSV set group parses.

---

## Phase 3: GymNote+ Clean Studio Shell, Welcome, Workouts & Dashboard

- Install `lucide-react`, `recharts`, and initialize `shadcn` (`npx shadcn@latest init -d`), verifying compatibility with Tailwind `4.3.3` + `@tailwindcss/turbopack` in `gymtracker/next.config.ts`.
- Build shared shell (`app/layout.tsx`, `components/theme-provider.tsx`, `components/app-shell.tsx`) with the locked theme hydration, Light/Deep-Navy toggle, and floating pill nav bar.
- Build routes:
  - `/` (from [`app.py`](app.py)): Welcome & quick-launch hub with live summary metrics.
  - `/workouts` (from [`pages/workout_management.py`](pages/workout_management.py)): Tabbed **Quick Note Logger** (locked grammar + live parse preview) + **Structured Form** (date, exercise, muscle group incl. `All`, sets string, RPE `0–10`), plus filterable/sortable history with **inline Edit & Delete** and CSV export.
  - `/dashboard` (from [`pages/dashboard.py`](pages/dashboard.py)): Weekly Goal ring + streak pill, KPI strip (workout days, avg workouts/day, muscle groups/week, avg RPE), **Muscle Distribution Radar Chart** (Grouped/Detailed toggle), **Recovering Muscle Body SVG**, **Workout Volume Heatmap**, and recent workouts table.

**Verification**: Lint & typecheck pass; adding, editing, and deleting workouts immediately updates `/workouts` and `/dashboard`. Theme toggle survives reload without a flash.

---

## Phase 4: Exercises, Progress Tracking & Insights Pages

- `/exercises` (from [`pages/exercise_analysis.py`](pages/exercise_analysis.py)): GymNote+-style exercise tracker with `1M / 3M / 6M / 1Y / All` timeframe pills relative to the latest workout date, `PR / 1RM / Weight vs Reps / Volume / Reps` metric pills, soft violet area progression chart with delta badge, dual-axis Weight vs. Reps view, summary stats, and recent sessions.
- `/progress` (from [`pages/progress_tracking.py`](pages/progress_tracking.py)): Date range selector + exercise filter with daily volume, average RPE, and weight progression charts.
- `/insights` (from [`pages/performance_insights.py`](pages/performance_insights.py)): 4 tabs — *Progress & Balance* (imbalance alerts, top 5 exercises, undertrained lifts), *Set & Rep PRs*, *Weekly/Monthly* (stacked weekly volume, full calendar heatmap, weekly RPE trend with warning threshold), and *Intensity & Recovery* (RPE zones, consecutive high-RPE fatigue alert, recent RPE trend).

**Verification**: Lint & typecheck pass; charts, filters, and empty states render cleanly in both Light and Deep-Navy modes.

---

## Phase 5: Bug-Fixed AI Recommenders & Persistent AI Coach Page

- Reimplement Python recommenders in TypeScript without scikit-learn (`gymtracker/lib/recommendations/`):
  - Feature engineering & recovery context from [`utils/ml_features.py`](utils/ml_features.py).
  - Collaborative filtering keyed by exercise name, not mismatched array indexes; content-based keyword/muscle embeddings + cosine similarity; sequence model that records consecutive exercise transitions within a day and from the last exercise of one training day to the first of the next; hybrid ranking; and context-aware recommendations from [`utils/ml_models.py`](utils/ml_models.py) and [`utils/ml_recommender.py`](utils/ml_recommender.py).
  - Complete workout builder from [`utils/complete_workout_recommender.py`](utils/complete_workout_recommender.py): `avg_reps` is the mean of per-session average reps; `squat` / `deadlift` / `curl` / `extension` checks use the **exercise name**.
  - Anchor the 7-day recent-exercise window to the latest workout date.
  - Skip the unused `RandomForestRegressor` path; keep simplified prediction accuracy.
- Build `/recommendations` (from [`pages/ml_recommendations.py`](pages/ml_recommendations.py)):
  - Mode selector, count slider, ranked cards, reasoning, model stats, and opt-in **Save to History** (`recommendation_history` in Neon with view/delete).
  - 5 analysis tabs: **Complete Workouts** (generate + **Save Plan** to `saved_workout_plans` in Neon + view/delete saved plans), Training Patterns, Exercise Preferences, Muscle Balance, and Workout Sequences.
- Add unit tests in `gymtracker/lib/__tests__/recommendations.test.ts`.

**Verification**: Unit tests pass; saved plans and recommendation history persist across page reloads. Unsaved generations do not create history rows.

---

## Phase 6: Docs, Production Build & Browser Verification

1. Update [`gymtracker/README.md`](gymtracker/README.md) with setup, `.env.local`, Drizzle migrate, CSV seed, unit tests, and `npm run dev`.
2. Run `npm run lint`, `npm test`, and `npm run build` (confirming `cacheComponents: true` builds cleanly).
3. Verify in the browser across all 7 routes in both Light and Deep-Navy modes: seeded dashboard, Quick Note & structured workout CRUD, charts/filters, muscle-region filter, and saving AI plans & recommendation history.

## Out of Scope

- Deleting the Streamlit app
- Auth / multi-user accounts
- Doubling `/side` loads into total bar weight
- Deploying to Vercel unless requested after the app works locally
