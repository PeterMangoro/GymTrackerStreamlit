"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ExercisesView } from "@/components/exercises-view";
import { ProgressView } from "@/components/progress-view";
import { PageHeader, Surface } from "@/components/surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WorkoutRecord } from "@/lib/data-processing";
import {
  defaultExercise,
  type ExerciseMetric,
  type Timeframe,
} from "@/lib/exercise-series";

export function ProgressTabsView({
  workouts,
  earliestDate,
  latestDate,
  initialTab,
}: {
  workouts: WorkoutRecord[];
  earliestDate: string | null;
  latestDate: string | null;
  initialTab: "overview" | "exercises";
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"overview" | "exercises">(initialTab);

  const [startDate, setStartDate] = useState(earliestDate ?? "");
  const [endDate, setEndDate] = useState(latestDate ?? "");
  const [overviewExercise, setOverviewExercise] = useState("All");

  const [selectedExercise, setSelectedExercise] = useState(() =>
    defaultExercise(workouts),
  );
  const [timeframe, setTimeframe] = useState<Timeframe>("All");
  const [metric, setMetric] = useState<ExerciseMetric>("PR");
  const [sessionsPage, setSessionsPage] = useState(1);

  function changeTab(next: string) {
    const value = next === "exercises" ? "exercises" : "overview";
    setTab(value);
    router.replace(
      value === "exercises" ? "/progress?tab=exercises" : "/progress",
      { scroll: false },
    );
  }

  if (workouts.length === 0) {
    return (
      <>
        <PageHeader
          title="Progress"
          description="Chart daily training and inspect one lift over time."
        />
        <Surface>
          <p className="text-sm text-muted-foreground">No workout data found.</p>
        </Surface>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Progress"
        description={`Daily trends and exercise tracking relative to latest workout date ${latestDate ?? "—"}.`}
      />

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList className="w-full">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="exercises">Exercises</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <ProgressView
            workouts={workouts}
            earliestDate={earliestDate}
            latestDate={latestDate}
            startDate={startDate}
            endDate={endDate}
            exercise={overviewExercise}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
            onExerciseChange={setOverviewExercise}
          />
        </TabsContent>

        <TabsContent value="exercises" className="mt-4">
          <ExercisesView
            workouts={workouts}
            latestDate={latestDate}
            exercise={selectedExercise}
            timeframe={timeframe}
            metric={metric}
            page={sessionsPage}
            onExerciseChange={(value) => {
              setSelectedExercise(value);
              setSessionsPage(1);
            }}
            onTimeframeChange={(value) => {
              setTimeframe(value);
              setSessionsPage(1);
            }}
            onMetricChange={setMetric}
            onPageChange={setSessionsPage}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}
