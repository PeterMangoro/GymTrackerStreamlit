import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { WorkoutsManager } from "@/components/workouts-manager";
import { loadWorkoutRecords } from "@/lib/workout-records";

async function WorkoutsContent() {
  const workouts = await loadWorkoutRecords();
  const latestDate = workouts.at(-1)?.date ?? "";

  return <WorkoutsManager workouts={workouts} latestDate={latestDate} />;
}

export default function WorkoutsPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading workouts..." />}>
      <WorkoutsContent />
    </Suspense>
  );
}
