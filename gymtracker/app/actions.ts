"use server";

import { updateTag } from "next/cache";
import * as z from "zod";

import {
  insertRecommendationHistory,
  insertWorkout,
  insertWorkoutPlan,
  insertWorkoutsBatch,
  patchWorkout,
  recommendationHistoryInputSchema,
  removeRecommendationHistory,
  removeWorkout,
  removeWorkoutPlan,
  savedWorkoutPlanInputSchema,
  workoutInputSchema,
  workoutUpdateSchema,
  idSchema,
  type ActionResult,
} from "@/lib/mutations";

export type { ActionResult };

export async function addWorkout(
  input: z.infer<typeof workoutInputSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await insertWorkout(input);
  if (result.success) {
    updateTag("workouts");
  }
  return result;
}

export async function addWorkoutsBatch(
  input: z.infer<typeof workoutInputSchema>[],
): Promise<ActionResult<{ ids: number[] }>> {
  const result = await insertWorkoutsBatch(input);
  if (result.success) {
    updateTag("workouts");
  }
  return result;
}

export async function updateWorkout(
  input: z.infer<typeof workoutUpdateSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await patchWorkout(input);
  if (result.success) {
    updateTag("workouts");
  }
  return result;
}

export async function deleteWorkout(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await removeWorkout(input);
  if (result.success) {
    updateTag("workouts");
  }
  return result;
}

export async function saveWorkoutPlan(
  input: z.infer<typeof savedWorkoutPlanInputSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await insertWorkoutPlan(input);
  if (result.success) {
    updateTag("saved-plans");
  }
  return result;
}

export async function deleteWorkoutPlan(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await removeWorkoutPlan(input);
  if (result.success) {
    updateTag("saved-plans");
  }
  return result;
}

export async function saveRecommendationHistory(
  input: z.infer<typeof recommendationHistoryInputSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await insertRecommendationHistory(input);
  if (result.success) {
    updateTag("recommendation-history");
  }
  return result;
}

export async function deleteRecommendationHistory(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ id: number }>> {
  const result = await removeRecommendationHistory(input);
  if (result.success) {
    updateTag("recommendation-history");
  }
  return result;
}
