import { eq } from "drizzle-orm";
import * as z from "zod";

import { db } from "@/db";
import {
  recommendationHistory,
  savedWorkoutPlans,
  workouts,
} from "@/db/schema";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const workoutInputSchema = z.object({
  date: dateSchema,
  exercise: z.string().trim().min(1),
  setsRepsWeight: z.string().trim().min(1),
  rpe: z.number().min(0).max(10),
  muscleGroup: z.string().trim().min(1),
});

export const workoutUpdateSchema = workoutInputSchema.extend({
  id: z.number().int().positive(),
});

export const idSchema = z.object({
  id: z.number().int().positive(),
});

const workoutPlanExerciseSchema = z.object({
  exercise: z.string().trim().min(1),
  muscleGroup: z.string().trim().min(1),
  sets: z.number().int().positive(),
  reps: z.number().int().nonnegative(),
  weight: z.number().nonnegative(),
  restTime: z.number().int().nonnegative(),
  rpeTarget: z.number().min(0).max(10),
  notes: z.string(),
});

export const savedWorkoutPlanInputSchema = z.object({
  title: z.string().trim().min(1),
  workoutType: z.string().trim().min(1),
  durationMinutes: z.number().int().positive(),
  estimatedDuration: z.number().int().nonnegative(),
  totalVolume: z.number().nonnegative(),
  exercises: z.array(workoutPlanExerciseSchema).min(1),
  tips: z.array(z.string()),
});

export const recommendationHistoryInputSchema = z.object({
  recommendationType: z.string().trim().min(1),
  count: z.number().int().positive(),
  recommendations: z.array(z.string().trim().min(1)).min(1),
  reasoning: z.string().trim().min(1),
});

export type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

function validationError(error: z.ZodError): ActionResult<never> {
  return {
    success: false,
    error: error.issues[0]?.message ?? "Invalid input",
  };
}

function dbError(error: unknown, fallback: string): ActionResult<never> {
  return {
    success: false,
    error: error instanceof Error ? error.message : fallback,
  };
}

export async function insertWorkout(
  input: z.infer<typeof workoutInputSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = workoutInputSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const [row] = await db
      .insert(workouts)
      .values(parsed.data)
      .returning({ id: workouts.id });

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to add workout");
  }
}

export async function insertWorkoutsBatch(
  input: z.infer<typeof workoutInputSchema>[],
): Promise<ActionResult<{ ids: number[] }>> {
  const parsed = z.array(workoutInputSchema).min(1).safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const rows = await db
      .insert(workouts)
      .values(parsed.data)
      .returning({ id: workouts.id });

    return { success: true, data: { ids: rows.map((row) => row.id) } };
  } catch (error) {
    return dbError(error, "Failed to save workouts");
  }
}

export async function patchWorkout(
  input: z.infer<typeof workoutUpdateSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = workoutUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const { id, ...values } = parsed.data;
    const [row] = await db
      .update(workouts)
      .set(values)
      .where(eq(workouts.id, id))
      .returning({ id: workouts.id });

    if (!row) {
      return { success: false, error: "Workout not found" };
    }

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to update workout");
  }
}

export async function removeWorkout(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const [row] = await db
      .delete(workouts)
      .where(eq(workouts.id, parsed.data.id))
      .returning({ id: workouts.id });

    if (!row) {
      return { success: false, error: "Workout not found" };
    }

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to delete workout");
  }
}

export async function insertWorkoutPlan(
  input: z.infer<typeof savedWorkoutPlanInputSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = savedWorkoutPlanInputSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const [row] = await db
      .insert(savedWorkoutPlans)
      .values(parsed.data)
      .returning({ id: savedWorkoutPlans.id });

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to save workout plan");
  }
}

export async function removeWorkoutPlan(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const [row] = await db
      .delete(savedWorkoutPlans)
      .where(eq(savedWorkoutPlans.id, parsed.data.id))
      .returning({ id: savedWorkoutPlans.id });

    if (!row) {
      return { success: false, error: "Saved workout plan not found" };
    }

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to delete workout plan");
  }
}

export async function insertRecommendationHistory(
  input: z.infer<typeof recommendationHistoryInputSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = recommendationHistoryInputSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const [row] = await db
      .insert(recommendationHistory)
      .values(parsed.data)
      .returning({ id: recommendationHistory.id });

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to save recommendation history");
  }
}

export async function removeRecommendationHistory(
  input: z.infer<typeof idSchema>,
): Promise<ActionResult<{ id: number }>> {
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const [row] = await db
      .delete(recommendationHistory)
      .where(eq(recommendationHistory.id, parsed.data.id))
      .returning({ id: recommendationHistory.id });

    if (!row) {
      return { success: false, error: "Recommendation history entry not found" };
    }

    return { success: true, data: { id: row.id } };
  } catch (error) {
    return dbError(error, "Failed to delete recommendation history");
  }
}
