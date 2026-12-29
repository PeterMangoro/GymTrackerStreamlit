import { desc } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/db";
import {
  recommendationHistory,
  savedWorkoutPlans,
  workouts,
} from "@/db/schema";

async function selectWorkouts() {
  return db.select().from(workouts).orderBy(workouts.date, workouts.id);
}

async function selectSavedWorkoutPlans() {
  return db
    .select()
    .from(savedWorkoutPlans)
    .orderBy(desc(savedWorkoutPlans.createdAt), desc(savedWorkoutPlans.id));
}

async function selectRecommendationHistory() {
  return db
    .select()
    .from(recommendationHistory)
    .orderBy(
      desc(recommendationHistory.createdAt),
      desc(recommendationHistory.id),
    );
}

export async function getWorkouts() {
  "use cache";
  cacheLife("max");
  cacheTag("workouts");

  return selectWorkouts();
}

export async function getSavedWorkoutPlans() {
  "use cache";
  cacheLife("max");
  cacheTag("saved-plans");

  return selectSavedWorkoutPlans();
}

export async function getRecommendationHistory() {
  "use cache";
  cacheLife("max");
  cacheTag("recommendation-history");

  return selectRecommendationHistory();
}

export async function getWorkoutsFresh() {
  return selectWorkouts();
}

export async function getSavedWorkoutPlansFresh() {
  return selectSavedWorkoutPlans();
}

export async function getRecommendationHistoryFresh() {
  return selectRecommendationHistory();
}
