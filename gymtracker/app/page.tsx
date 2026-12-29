import { Suspense } from "react";

import { DashboardView } from "@/components/dashboard-view";
import { PageSkeleton } from "@/components/page-skeleton";
import { buildAnalytics } from "@/lib/analytics";
import { loadWorkoutRecords } from "@/lib/workout-records";

async function HomeContent() {
  const workouts = await loadWorkoutRecords();
  return (
    <DashboardView snapshot={buildAnalytics(workouts)} workouts={workouts} />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading dashboard..." />}>
      <HomeContent />
    </Suspense>
  );
}
