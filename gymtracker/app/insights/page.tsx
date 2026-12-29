import { Suspense } from "react";

import { InsightsView } from "@/components/insights-view";
import { PageSkeleton } from "@/components/page-skeleton";
import { buildAnalytics } from "@/lib/analytics";
import { loadWorkoutRecords } from "@/lib/workout-records";

async function InsightsContent() {
  const workouts = await loadWorkoutRecords();
  return <InsightsView snapshot={buildAnalytics(workouts)} />;
}

export default function InsightsPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading insights..." />}>
      <InsightsContent />
    </Suspense>
  );
}
