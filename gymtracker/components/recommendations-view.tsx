"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  deleteRecommendationHistory,
  deleteWorkoutPlan,
  saveRecommendationHistory,
  saveWorkoutPlan,
} from "@/app/actions";
import {
  generateCompleteWorkoutAction,
  generateRecommendationsAction,
} from "@/app/coach-actions";
import { SimpleBarChart, TrendLineChart } from "@/components/charts";
import { CoachChat } from "@/components/coach-chat";
import { PageHeader, Surface, fieldClassName } from "@/components/surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TablePagination,
  slicePage,
  useTablePagination,
} from "@/components/table-pagination";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WorkoutRecord } from "@/lib/data-processing";
import { formatNumber, formatVolume } from "@/lib/format";
import {
  exercisePreferenceCharts,
  muscleBalanceCharts,
  trainingPatternCharts,
  workoutSequenceStats,
} from "@/lib/recommendations/analysis";
import {
  WORKOUT_TYPES,
  type CompleteWorkout,
  type HistoryView,
  type RecommendationMode,
  type RecommendationResult,
  type SavedPlanView,
  type WorkoutType,
} from "@/lib/recommendations/types";

const MODE_LABELS: Record<RecommendationMode, string> = {
  hybrid: "Hybrid",
  context_aware: "Context-aware",
  collaborative: "Collaborative",
  content: "Content-based",
  sequence: "Sequence",
};

const WORKOUT_LABELS: Record<WorkoutType, string> = {
  balanced: "Balanced full body",
  upper_body: "Upper body",
  lower_body: "Lower body",
  push: "Push",
  pull: "Pull",
  cardio: "Cardio",
};

export function RecommendationsView({
  workouts,
  savedPlans,
  history,
  openaiConfigured,
  openaiModel,
}: {
  workouts: WorkoutRecord[];
  savedPlans: SavedPlanView[];
  history: HistoryView[];
  openaiConfigured: boolean;
  openaiModel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [count, setCount] = useState(5);
  const [workoutType, setWorkoutType] = useState<WorkoutType>("balanced");
  const [duration, setDuration] = useState(60);
  const [generated, setGenerated] = useState<RecommendationResult | null>(null);
  const [plan, setPlan] = useState<CompleteWorkout | null>(null);
  const [message, setMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [openHistoryId, setOpenHistoryId] = useState<number | null>(null);
  const [openPlanId, setOpenPlanId] = useState<number | null>(null);

  const patterns = useMemo(() => trainingPatternCharts(workouts), [workouts]);
  const preferences = useMemo(
    () => exercisePreferenceCharts(workouts),
    [workouts],
  );
  const balance = useMemo(() => muscleBalanceCharts(workouts), [workouts]);
  const sequences = useMemo(() => workoutSequenceStats(workouts), [workouts]);
  const historyPagination = useTablePagination(
    history.length,
    10,
    String(history.length),
  );
  const pagedHistory = slicePage(
    history,
    historyPagination.page,
    historyPagination.pageSize,
  );

  function runAction(
    action: () => Promise<{ success: boolean; error?: string }>,
    successText: string,
  ) {
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        setMessage({
          kind: "error",
          text: result.error ?? "Something went wrong.",
        });
        return;
      }
      setMessage({ kind: "success", text: successText });
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="AI Coach"
        description="OpenAI recommendations and complete workouts stay local until you save them."
      />

      {!openaiConfigured ? (
        <p className="mb-4 rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          OPENAI_API_KEY is not set. Add it to gymtracker/.env.local to generate
          plans or chat with the coach.
        </p>
      ) : null}

      {message ? (
        <p
          className={
            message.kind === "success"
              ? "mb-4 rounded-2xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
              : "mb-4 rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
          }
        >
          {message.text}
        </p>
      ) : null}

      {workouts.length === 0 ? (
        <Surface className="mb-4">
          <p className="text-sm text-muted-foreground">
            No workout data found yet. You can still ask the coach to log a first
            session.
          </p>
        </Surface>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <Surface>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="rec-count">
                Number of recommendations: {count}
              </Label>
              <input
                id="rec-count"
                type="range"
                min={3}
                max={10}
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
                className="h-11 w-full accent-primary md:h-8"
              />
            </div>
            <Button
              type="button"
              disabled={pending || !openaiConfigured}
              onClick={() =>
                startTransition(async () => {
                  const result = await generateRecommendationsAction({ count });
                  if (!result.success) {
                    setGenerated(null);
                    setMessage({ kind: "error", text: result.error });
                    return;
                  }
                  setGenerated(result.data);
                  setMessage(null);
                })
              }
            >
              {pending ? "Generating..." : "Generate Recommendations"}
            </Button>
          </div>

          {generated ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{generated.type}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {generated.reasoning}
                  </p>
                </div>
                <Button
                  type="button"
                  disabled={pending || generated.recommendations.length === 0}
                  onClick={() =>
                    runAction(
                      () =>
                        saveRecommendationHistory({
                          recommendationType: "openai",
                          count,
                          recommendations: generated.recommendations,
                          reasoning: generated.reasoning || generated.type,
                        }),
                      "Saved recommendation to history.",
                    )
                  }
                >
                  Save to History
                </Button>
              </div>

              <div className="grid gap-3">
                {generated.recommendations.map((exercise, index) => (
                  <div
                    key={`${exercise}-${index}`}
                    className="flex items-center justify-between rounded-2xl border border-border px-4 py-3"
                  >
                    <div>
                      <p className="text-xs text-muted-foreground">#{index + 1}</p>
                      <p className="text-lg font-semibold">{exercise}</p>
                    </div>
                    <Badge>{index + 1}</Badge>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">
              Generate ranked exercises from your logged history.
            </p>
          )}
        </Surface>

        <Surface>
          <h2 className="mb-3 font-semibold">Coach status</h2>
          <div className="grid gap-3">
            {[
              ["Provider", "OpenAI"],
              ["Model", openaiModel],
              ["Workouts", String(workouts.length)],
              [
                "Latest session",
                workouts.at(-1)?.date ?? "None",
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-2xl bg-muted/60 px-3 py-2"
              >
                <span className="text-sm text-muted-foreground">{label}</span>
                <span className="font-semibold tabular-nums">{value}</span>
              </div>
            ))}
            <p
              className={
                openaiConfigured
                  ? "text-sm text-emerald-600 dark:text-emerald-400"
                  : "text-sm text-destructive"
              }
            >
              {openaiConfigured ? "OpenAI ready" : "OpenAI key missing"}
            </p>
          </div>
        </Surface>
      </div>

      <CoachChat openaiConfigured={openaiConfigured} />

      <Tabs defaultValue="complete" className="mt-4">
        <TabsList className="w-full">
          <TabsTrigger value="complete">Complete Workouts</TabsTrigger>
          <TabsTrigger value="patterns">Training Patterns</TabsTrigger>
          <TabsTrigger value="preferences">Exercise Preferences</TabsTrigger>
          <TabsTrigger value="balance">Muscle Balance</TabsTrigger>
          <TabsTrigger value="sequences">Workout Sequences</TabsTrigger>
        </TabsList>

        <TabsContent value="complete" className="mt-4 space-y-4">
          <Surface className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="workout-type">Workout type</Label>
              <select
                id="workout-type"
                className={fieldClassName}
                value={workoutType}
                onChange={(event) =>
                  setWorkoutType(event.target.value as WorkoutType)
                }
              >
                {WORKOUT_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {WORKOUT_LABELS[option]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="workout-duration">Duration: {duration} min</Label>
              <input
                id="workout-duration"
                type="range"
                min={30}
                max={120}
                step={5}
                value={duration}
                onChange={(event) => setDuration(Number(event.target.value))}
                className="h-11 w-full accent-primary md:h-8"
              />
            </div>
            <Button
              type="button"
              disabled={pending || !openaiConfigured}
              onClick={() =>
                startTransition(async () => {
                  const result = await generateCompleteWorkoutAction({
                    workoutType,
                    durationMinutes: duration,
                  });
                  if (!result.success) {
                    setPlan(null);
                    setMessage({ kind: "error", text: result.error });
                    return;
                  }
                  setPlan(result.data);
                  setMessage(null);
                })
              }
            >
              {pending ? "Generating..." : "Generate Complete Workout"}
            </Button>
          </Surface>

          {plan ? (
            <Surface className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">
                    {WORKOUT_LABELS[plan.workoutType]}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    ~{plan.estimatedDuration} min · {plan.exercises.length}{" "}
                    exercises · {formatVolume(plan.totalVolume)}
                  </p>
                </div>
                <Button
                  type="button"
                  disabled={pending || plan.exercises.length === 0}
                  onClick={() =>
                    runAction(
                      () =>
                        saveWorkoutPlan({
                          title: `${WORKOUT_LABELS[plan.workoutType]} · ${plan.durationMinutes} min`,
                          workoutType: plan.workoutType,
                          durationMinutes: plan.durationMinutes,
                          estimatedDuration: plan.estimatedDuration,
                          totalVolume: plan.totalVolume,
                          exercises: plan.exercises,
                          tips: plan.tips,
                        }),
                      "Saved workout plan.",
                    )
                  }
                >
                  Save Plan
                </Button>
              </div>

              <div className="grid gap-3">
                {plan.exercises.map((exercise, index) => (
                  <div
                    key={`${exercise.exercise}-${index}`}
                    className="rounded-2xl border border-border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">
                        #{index + 1} {exercise.exercise}
                      </h3>
                      <Badge variant="outline">{exercise.muscleGroup}</Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                      <p>Sets {exercise.sets}</p>
                      <p>Reps {exercise.reps}</p>
                      <p>{formatVolume(exercise.weight)}</p>
                      <p>Rest {exercise.restTime}s</p>
                      <p>RPE {formatNumber(exercise.rpeTarget)}</p>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {exercise.notes}
                    </p>
                  </div>
                ))}
              </div>

              <ul className="space-y-2 text-sm text-muted-foreground">
                {plan.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </Surface>
          ) : (
            <Surface>
              <p className="text-sm text-muted-foreground">
                Generate a complete workout to see sets, reps, and weights.
              </p>
            </Surface>
          )}

          <Surface>
            <h2 className="mb-3 font-semibold">Saved plans</h2>
            {savedPlans.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No saved plans yet. Generate a workout and save it.
              </p>
            ) : (
              <div className="space-y-3">
                {savedPlans.map((saved) => (
                  <div
                    key={saved.id}
                    className="rounded-2xl border border-border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{saved.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {saved.createdAt.slice(0, 16).replace("T", " ")}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setOpenPlanId((current) =>
                              current === saved.id ? null : saved.id,
                            )
                          }
                        >
                          {openPlanId === saved.id ? "Hide" : "View"}
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            runAction(
                              () => deleteWorkoutPlan({ id: saved.id }),
                              "Deleted saved workout plan.",
                            )
                          }
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                    {openPlanId === saved.id ? (
                      <div className="mt-3 space-y-1 text-sm">
                        <p>
                          {saved.workoutType.replace("_", " ")} · ~
                          {saved.estimatedDuration} min ·{" "}
                          {formatVolume(saved.totalVolume)}
                        </p>
                        {saved.exercises.map((exercise, index) => (
                          <p key={`${saved.id}-${exercise.exercise}-${index}`}>
                            {index + 1}. {exercise.exercise} — {exercise.sets}x
                            {exercise.reps} @ {formatVolume(exercise.weight)}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </TabsContent>

        <TabsContent value="patterns" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Weekly training volume</h2>
            <TrendLineChart
              data={patterns.weeklyVolume}
              dataKey="volume"
              name="Volume"
              color="#F97316"
            />
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">RPE distribution</h2>
            <SimpleBarChart
              data={patterns.rpeDistribution}
              dataKey="count"
              nameKey="name"
              color="#8B5CF6"
            />
          </Surface>
        </TabsContent>

        <TabsContent value="preferences" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Top 10 most frequent exercises</h2>
            <SimpleBarChart
              data={preferences.topExercises}
              dataKey="count"
              nameKey="name"
              color="#8B5CF6"
              layout="vertical"
            />
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">Exercise variety over time</h2>
            <TrendLineChart
              data={preferences.monthlyVariety}
              dataKey="count"
              name="Unique exercises"
              color="#10B981"
            />
          </Surface>
        </TabsContent>

        <TabsContent value="balance" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Training volume by muscle group</h2>
            <SimpleBarChart
              data={balance.volume}
              dataKey="volume"
              nameKey="name"
              color="#F97316"
            />
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">Workout frequency by muscle group</h2>
            <SimpleBarChart
              data={balance.frequency}
              dataKey="count"
              nameKey="name"
              color="#8B5CF6"
            />
          </Surface>
        </TabsContent>

        <TabsContent value="sequences" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Workout frequency by day of week</h2>
            <SimpleBarChart
              data={sequences.byDay}
              dataKey="count"
              nameKey="name"
              color="#F97316"
            />
          </Surface>
          <Surface className="grid gap-3 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Workout days</p>
              <p className="text-2xl font-semibold tabular-nums">
                {sequences.workoutDays}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Rest days</p>
              <p className="text-2xl font-semibold tabular-nums">
                {sequences.restDays}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Workout frequency</p>
              <p className="text-2xl font-semibold tabular-nums">
                {formatNumber(sequences.workoutFrequency * 100, 0)}%
              </p>
            </div>
          </Surface>
        </TabsContent>
      </Tabs>

      <Surface className="mt-4">
        <h2 className="mb-3 font-semibold">Recommendation history</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No saved recommendations yet. Generate a result and use Save to
            History.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Saved</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Count</TableHead>
                <TableHead>Recommendations</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedHistory.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="tabular-nums">
                    {entry.createdAt.slice(0, 16).replace("T", " ")}
                  </TableCell>
                  <TableCell>
                    {entry.recommendationType === "openai"
                      ? "OpenAI Coach"
                      : (MODE_LABELS[entry.recommendationType as RecommendationMode] ??
                        entry.recommendationType)}
                  </TableCell>
                  <TableCell className="tabular-nums">{entry.count}</TableCell>
                  <TableCell>
                    {openHistoryId === entry.id
                      ? `${entry.recommendations.join(", ")} — ${entry.reasoning}`
                      : entry.recommendations.slice(0, 2).join(", ")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setOpenHistoryId((current) =>
                            current === entry.id ? null : entry.id,
                          )
                        }
                      >
                        {openHistoryId === entry.id ? "Hide" : "View"}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          runAction(
                            () =>
                              deleteRecommendationHistory({ id: entry.id }),
                            "Deleted recommendation history entry.",
                          )
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {history.length > 0 ? (
          <TablePagination
            page={historyPagination.page}
            pageSize={historyPagination.pageSize}
            totalItems={history.length}
            onPageChange={historyPagination.setPage}
          />
        ) : null}
      </Surface>
    </>
  );
}
