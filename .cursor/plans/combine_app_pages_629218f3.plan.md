---
name: Combine App Pages & Paginate Tables
overview: Merge Home with Dashboard and Progress with Exercises into five primary routes (with redirects), preserve independent tab filter state, and add reusable pagination across data tables.
todos:
  - id: home-dashboard
    content: Make / the dashboard, redirect /dashboard to /, and drop the welcome hub
    status: completed
  - id: progress-exercises
    content: Combine /progress (Overview + Exercises tabs with lifted filter state, single header, and ?tab=exercises support) and redirect /exercises to /progress?tab=exercises
    status: completed
  - id: table-pagination
    content: Add reusable TablePagination component and paginate tables across Workouts, Dashboard, Progress/Exercises, Insights, and AI Coach
    status: completed
  - id: nav-docs
    content: Update pill nav in app-shell.tsx and route table in gymtracker/README.md for the five remaining pages
    status: completed
  - id: verify
    content: Run lint/tests/build and verify combined pages, redirects, tab state, and table pagination in the browser
    status: completed
isProject: false
---

# Combine App Pages & Paginate Tables

The app currently has 7 routes and renders unpaginated (or hard-sliced) tables. After this change the pill nav has **5 primary routes** (**Home**, **Insights**, **Progress**, **Workouts**, **AI Coach**) and long tables use a shared pagination control.

## 1. Home becomes the Dashboard

[`gymtracker/app/page.tsx`](gymtracker/app/page.tsx) stops rendering the welcome hub (summary cards, launch grid, “Open dashboard”). It loads workouts and renders [`DashboardView`](gymtracker/components/dashboard-view.tsx), using the same cached data loader as [`gymtracker/app/dashboard/page.tsx`](gymtracker/app/dashboard/page.tsx).

- Keep the existing dashboard header, weekly goal ring, KPI strip, radar chart, interactive recovering muscle body SVG, volume heatmap, and muscle-region filter.
- Header already provides the **Log** action to `/workouts`.
- [`gymtracker/app/dashboard/page.tsx`](gymtracker/app/dashboard/page.tsx) calls `redirect("/")`.

## 2. Progress absorbs Exercises

[`gymtracker/app/progress/page.tsx`](gymtracker/app/progress/page.tsx) renders a single combined client wrapper (e.g., `ProgressTabsView`) with two tabs using [`Tabs`](gymtracker/components/ui/tabs.tsx):

- **Overview**: current [`ProgressView`](gymtracker/components/progress-view.tsx) (date range, exercise filter, daily volume / RPE / weight progression charts).
- **Exercises**: current [`ExercisesView`](gymtracker/components/exercises-view.tsx) (exercise picker, `1M / 3M / 6M / 1Y / All` timeframe pills, `PR / 1RM / Weight vs Reps / Volume / Reps` metric pills, violet area / dual-axis chart, paginated session table).

Implementation details:
- **Single header & empty state**: Render one shared `<PageHeader title="Progress">` and empty-workout fallback at the top level of the combined view; remove or suppress duplicate inner `<PageHeader>` blocks in `ProgressView` and `ExercisesView`.
- **Preserve independent filter state**: Because Radix `TabsContent` unmounts inactive tabs by default (and `forceMount` + `hidden` can cause Recharts `0×0` sizing issues), lift both tabs' filter state (`startDate`, `endDate`, `overviewExercise`, `selectedExercise`, `timeframe`, `metric`, and page index) into the parent wrapper so switching tabs never resets filters.
- **Deep-link & redirect**: [`gymtracker/app/exercises/page.tsx`](gymtracker/app/exercises/page.tsx) calls `redirect("/progress?tab=exercises")`. The `/progress` wrapper reads `useSearchParams().get("tab")` inside `<Suspense>` (keeping `cacheComponents: true` prerendering valid) so `/exercises` lands directly on the **Exercises** tab.

## 3. Paginate Tables

Add a reusable client component [`gymtracker/components/table-pagination.tsx`](gymtracker/components/table-pagination.tsx):
- Displays `Showing X–Y of Z`, `Page N of M`, and `Previous` / `Next` buttons.
- Auto-hides when `totalItems <= pageSize` so short tables stay uncluttered.
- Clamps current page safely whenever rows are filtered, sorted, or deleted (resetting to page 1 on filter/sort changes).

Apply pagination across the app's tables:
- **Workouts** ([`workouts-manager.tsx`](gymtracker/components/workouts-manager.tsx)): Paginate the **Workout history** table (15 rows/page); reset to page 1 when muscle filter, exercise filter, or sort changes; keep CSV export exporting all filtered rows (not just the current page).
- **Home / Dashboard** ([`dashboard-view.tsx`](gymtracker/components/dashboard-view.tsx)): Paginate **Recent workouts** (10 rows/page) across all matching workouts (newest first) instead of hard-truncating at 10; reset to page 1 when the muscle-body filter changes.
- **Progress → Exercises** ([`exercises-view.tsx`](gymtracker/components/exercises-view.tsx)): Paginate **Sessions** (10 rows/page) across all sessions in the selected timeframe instead of hard-truncating at 5; reset to page 1 when exercise or timeframe changes.
- **Insights** ([`insights-view.tsx`](gymtracker/components/insights-view.tsx)): Paginate **Muscle group imbalance**, **Set and rep personal records**, and **Recent RPE trend** tables (10 rows/page; auto-hidden if ≤ 10 rows).
- **AI Coach** ([`recommendations-view.tsx`](gymtracker/components/recommendations-view.tsx)): Paginate **Recommendation history** table (10 rows/page).

## 4. Shell, Docs, and Redirects

- Update [`gymtracker/components/app-shell.tsx`](gymtracker/components/app-shell.tsx):
  - Remove Dashboard and Exercises from the pill nav so it shows **Home**, **Insights**, **Progress**, **Workouts**, and **AI Coach**.
  - Home (`/`) is active on `/`; Progress is active on `/progress`.
- Update the route table in [`gymtracker/README.md`](gymtracker/README.md).
- Keep explicit `redirect()` page files at `/dashboard` → `/` and `/exercises` → `/progress?tab=exercises`.

## Verification

- Run `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` (verifying `cacheComponents: true` static prerendering with `useSearchParams()` inside `<Suspense>`).
- Verify in the browser:
  - `/` renders the full Dashboard with paginated Recent workouts and working muscle-region filter.
  - `/dashboard` redirects to `/` and `/exercises` redirects to `/progress?tab=exercises` (landing on the Exercises tab).
  - Switching between **Overview** and **Exercises** on `/progress` preserves each tab's filters.
  - Table pagination works across `/workouts`, `/`, `/progress`, `/insights`, and `/recommendations`, and CSV export on `/workouts` still exports all filtered rows.
  - Light and Deep-Navy themes both render cleanly.
