import { Suspense } from "react";
import { connection } from "next/server";

import { PageSkeleton } from "@/components/page-skeleton";
import { RecommendationsView } from "@/components/recommendations-view";
import { getCoachStatus } from "@/lib/ai/config";
import { getRecommendationHistory, getSavedWorkoutPlans } from "@/lib/queries";
import { loadWorkoutRecords } from "@/lib/workout-records";

export const maxDuration = 60;

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

async function RecommendationsContent() {
  await connection();
  const [workouts, plans, history] = await Promise.all([
    loadWorkoutRecords(),
    getSavedWorkoutPlans(),
    getRecommendationHistory(),
  ]);
  const coach = getCoachStatus();

  return (
    <RecommendationsView
      workouts={workouts}
      openaiConfigured={coach.configured}
      openaiModel={coach.model}
      savedPlans={plans.map((plan) => ({
        id: plan.id,
        title: plan.title,
        workoutType: plan.workoutType,
        durationMinutes: plan.durationMinutes,
        estimatedDuration: plan.estimatedDuration,
        totalVolume: plan.totalVolume,
        exercises: plan.exercises,
        tips: plan.tips,
        createdAt: toIso(plan.createdAt),
      }))}
      history={history.map((entry) => ({
        id: entry.id,
        recommendationType: entry.recommendationType,
        count: entry.count,
        recommendations: entry.recommendations,
        reasoning: entry.reasoning,
        createdAt: toIso(entry.createdAt),
      }))}
    />
  );
}

export default function RecommendationsPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading AI Coach..." />}>
      <RecommendationsContent />
    </Suspense>
  );
}
