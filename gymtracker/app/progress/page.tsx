import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { ProgressTabsView } from "@/components/progress-tabs-view";
import { loadWorkoutRecords } from "@/lib/workout-records";

async function ProgressContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [workouts, params] = await Promise.all([
    loadWorkoutRecords(),
    searchParams,
  ]);
  const tabValue = Array.isArray(params.tab) ? params.tab[0] : params.tab;

  return (
    <ProgressTabsView
      workouts={workouts}
      earliestDate={workouts[0]?.date ?? null}
      latestDate={workouts.at(-1)?.date ?? null}
      initialTab={tabValue === "exercises" ? "exercises" : "overview"}
    />
  );
}

export default function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading progress..." />}>
      <ProgressContent searchParams={searchParams} />
    </Suspense>
  );
}
