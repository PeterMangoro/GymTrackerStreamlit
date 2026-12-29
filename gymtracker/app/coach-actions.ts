"use server";

import * as z from "zod";

import type { ActionResult } from "@/app/actions";
import {
  OPENAI_SETUP_ERROR,
  hasOpenAIApiKey,
} from "@/lib/ai/config";
import {
  generateCoachCompleteWorkout,
  generateCoachRecommendations,
} from "@/lib/ai/coach";
import {
  WORKOUT_TYPES,
  type CompleteWorkout,
  type RecommendationResult,
} from "@/lib/recommendations/types";

const recommendationInputSchema = z.object({
  count: z.number().int().min(3).max(10),
});

const completeWorkoutInputSchema = z.object({
  workoutType: z.enum(WORKOUT_TYPES),
  durationMinutes: z.number().int().min(30).max(120),
});

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export async function generateRecommendationsAction(
  input: z.infer<typeof recommendationInputSchema>,
): Promise<ActionResult<RecommendationResult>> {
  if (!hasOpenAIApiKey()) {
    return { success: false, error: OPENAI_SETUP_ERROR };
  }

  const parsed = recommendationInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  try {
    const data = await generateCoachRecommendations(parsed.data.count);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error, "Failed to generate recommendations"),
    };
  }
}

export async function generateCompleteWorkoutAction(
  input: z.infer<typeof completeWorkoutInputSchema>,
): Promise<ActionResult<CompleteWorkout>> {
  if (!hasOpenAIApiKey()) {
    return { success: false, error: OPENAI_SETUP_ERROR };
  }

  const parsed = completeWorkoutInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  try {
    const data = await generateCoachCompleteWorkout(
      parsed.data.workoutType,
      parsed.data.durationMinutes,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error, "Failed to generate a complete workout"),
    };
  }
}
