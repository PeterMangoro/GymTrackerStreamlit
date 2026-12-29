import "server-only";

import { tool } from "ai";
import { revalidateTag } from "next/cache";
import * as z from "zod";

import { buildAnalytics } from "@/lib/analytics";
import {
  insertRecommendationHistory,
  insertWorkout,
  insertWorkoutPlan,
  insertWorkoutsBatch,
  patchWorkout,
  removeRecommendationHistory,
  removeWorkout,
  removeWorkoutPlan,
} from "@/lib/mutations";
import {
  getRecommendationHistoryFresh,
  getSavedWorkoutPlansFresh,
} from "@/lib/queries";
import { parseQuickNote } from "@/lib/quick-note";
import { WORKOUT_TYPES } from "@/lib/recommendations/types";
import { loadWorkoutRecordsFresh } from "@/lib/workout-records";

import {
  generateCoachCompleteWorkout,
  generateCoachRecommendations,
} from "./coach";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

const workoutFieldsSchema = z.object({
  date: dateSchema,
  exercise: z.string().trim().min(1),
  setsRepsWeight: z.string().trim().min(1),
  rpe: z.number().min(0).max(10),
  muscleGroup: z.string().trim().min(1),
});

function unwrap<T>(result: { success: true; data: T } | { success: false; error: string }) {
  if (!result.success) {
    return { error: result.error };
  }
  return result.data;
}

function commitWrite<T>(
  result: { success: true; data: T } | { success: false; error: string },
  tag: "workouts" | "saved-plans" | "recommendation-history",
) {
  if (result.success) {
    revalidateTag(tag, { expire: 0 });
  }
  return unwrap(result);
}

export const coachTools = {
  getRecentWorkouts: tool({
    description:
      "Read recent logged workouts. Use this before updating, deleting, or summarizing training history.",
    inputSchema: z.object({
      limit: z.number().int().min(1).max(50).optional(),
    }),
    execute: async ({ limit }) => {
      const workouts = await loadWorkoutRecordsFresh();
      const recent = [...workouts]
        .sort((a, b) => {
          if (a.date === b.date) {
            return (b.id ?? 0) - (a.id ?? 0);
          }
          return a.date < b.date ? 1 : -1;
        })
        .slice(0, limit ?? 15);
      return { count: workouts.length, workouts: recent };
    },
  }),
  getWorkoutById: tool({
    description: "Read one logged workout by its numeric id.",
    inputSchema: z.object({
      id: z.number().int().positive(),
    }),
    execute: async ({ id }) => {
      const workouts = await loadWorkoutRecordsFresh();
      const workout = workouts.find((row) => row.id === id);
      if (!workout) {
        return { error: `Workout ${id} was not found.` };
      }
      return workout;
    },
  }),
  getAnalyticsSnapshot: tool({
    description:
      "Read the current analytics snapshot: latest date, weekly goal, recovery, PRs, muscle balance, fatigue, and recent sessions.",
    inputSchema: z.object({}),
    execute: async () => {
      const workouts = await loadWorkoutRecordsFresh();
      return buildAnalytics(workouts);
    },
  }),
  getSavedPlans: tool({
    description: "List saved complete workout plans.",
    inputSchema: z.object({}),
    execute: async () => {
      const plans = await getSavedWorkoutPlansFresh();
      return plans.map((plan) => ({
        id: plan.id,
        title: plan.title,
        workoutType: plan.workoutType,
        durationMinutes: plan.durationMinutes,
        estimatedDuration: plan.estimatedDuration,
        totalVolume: plan.totalVolume,
        exercises: plan.exercises,
        tips: plan.tips,
        createdAt:
          plan.createdAt instanceof Date
            ? plan.createdAt.toISOString()
            : String(plan.createdAt),
      }));
    },
  }),
  getRecommendationHistory: tool({
    description: "List saved recommendation history entries.",
    inputSchema: z.object({}),
    execute: async () => {
      const history = await getRecommendationHistoryFresh();
      return history.map((entry) => ({
        id: entry.id,
        recommendationType: entry.recommendationType,
        count: entry.count,
        recommendations: entry.recommendations,
        reasoning: entry.reasoning,
        createdAt:
          entry.createdAt instanceof Date
            ? entry.createdAt.toISOString()
            : String(entry.createdAt),
      }));
    },
  }),
  recommendExercises: tool({
    description:
      "Generate ranked exercise recommendations from the athlete's current training history.",
    inputSchema: z.object({
      count: z.number().int().min(3).max(10).optional(),
    }),
    execute: async ({ count }) => generateCoachRecommendations(count ?? 5),
  }),
  recommendCompleteWorkout: tool({
    description:
      "Generate a complete workout plan with sets, reps, weights, rest, and tips.",
    inputSchema: z.object({
      workoutType: z.enum(WORKOUT_TYPES).optional(),
      durationMinutes: z.number().int().min(30).max(120).optional(),
    }),
    execute: async ({ workoutType, durationMinutes }) =>
      generateCoachCompleteWorkout(workoutType ?? "balanced", durationMinutes ?? 60),
  }),
  addWorkout: tool({
    description:
      "Log one workout. setsRepsWeight must use the app notation, for example 3x10x80kg, 3xfailure, 3x10/side, BW, or Rest Day 0.",
    inputSchema: workoutFieldsSchema,
    execute: async (input) => commitWrite(await insertWorkout(input), "workouts"),
  }),
  updateWorkout: tool({
    description: "Update an existing logged workout by id.",
    inputSchema: workoutFieldsSchema.extend({
      id: z.number().int().positive(),
    }),
    execute: async (input) => commitWrite(await patchWorkout(input), "workouts"),
  }),
  addQuickNote: tool({
    description:
      "Parse a Quick Note and log every line. Each line is one exercise. Unresolved muscle groups must be supplied in muscleOverrides.",
    inputSchema: z.object({
      date: dateSchema,
      note: z.string().trim().min(1),
      defaultRpe: z.number().min(0).max(10).optional(),
      muscleOverrides: z.record(z.string(), z.string()).optional(),
    }),
    execute: async ({ date, note, defaultRpe, muscleOverrides }) => {
      const workouts = await loadWorkoutRecordsFresh();
      const parsed = parseQuickNote(note, {
        date,
        defaultRpe,
        history: workouts,
        muscleOverrides,
      });

      if (parsed.lines.length === 0) {
        return { error: "Add at least one Quick Note line." };
      }
      if (parsed.unresolvedCount > 0) {
        return {
          error: "Resolve every Quick Note line before saving.",
          lines: parsed.lines,
        };
      }

      return commitWrite(
        await insertWorkoutsBatch(
          parsed.lines.map((line) => ({
            date,
            exercise: line.exercise,
            setsRepsWeight: line.setsRepsWeight,
            rpe: line.rpe,
            muscleGroup: line.muscleGroup as string,
          })),
        ),
        "workouts",
      );
    },
  }),
  saveWorkoutPlan: tool({
    description: "Save a generated complete workout plan to history.",
    inputSchema: z.object({
      title: z.string().trim().min(1),
      workoutType: z.string().trim().min(1),
      durationMinutes: z.number().int().positive(),
      estimatedDuration: z.number().int().nonnegative(),
      totalVolume: z.number().nonnegative(),
      exercises: z
        .array(
          z.object({
            exercise: z.string().trim().min(1),
            muscleGroup: z.string().trim().min(1),
            sets: z.number().int().positive(),
            reps: z.number().int().nonnegative(),
            weight: z.number().nonnegative(),
            restTime: z.number().int().nonnegative(),
            rpeTarget: z.number().min(0).max(10),
            notes: z.string(),
          }),
        )
        .min(1),
      tips: z.array(z.string()),
    }),
    execute: async (input) =>
      commitWrite(await insertWorkoutPlan(input), "saved-plans"),
  }),
  saveRecommendationHistory: tool({
    description: "Save ranked exercise recommendations to history.",
    inputSchema: z.object({
      recommendationType: z.string().trim().min(1),
      count: z.number().int().positive(),
      recommendations: z.array(z.string().trim().min(1)).min(1),
      reasoning: z.string().trim().min(1),
    }),
    execute: async (input) =>
      commitWrite(await insertRecommendationHistory(input), "recommendation-history"),
  }),
  deleteWorkout: tool({
    description:
      "Delete a logged workout by id. The user must confirm this in chat before it runs.",
    inputSchema: z.object({
      id: z.number().int().positive(),
    }),
    execute: async ({ id }) =>
      commitWrite(await removeWorkout({ id }), "workouts"),
  }),
  deleteWorkoutPlan: tool({
    description:
      "Delete a saved workout plan by id. The user must confirm this in chat before it runs.",
    inputSchema: z.object({
      id: z.number().int().positive(),
    }),
    execute: async ({ id }) =>
      commitWrite(await removeWorkoutPlan({ id }), "saved-plans"),
  }),
  deleteRecommendationHistory: tool({
    description:
      "Delete a saved recommendation history entry by id. The user must confirm this in chat before it runs.",
    inputSchema: z.object({
      id: z.number().int().positive(),
    }),
    execute: async ({ id }) =>
      commitWrite(await removeRecommendationHistory({ id }), "recommendation-history"),
  }),
};

export const coachToolApproval = {
  deleteWorkout: "user-approval",
  deleteWorkoutPlan: "user-approval",
  deleteRecommendationHistory: "user-approval",
} as const;
