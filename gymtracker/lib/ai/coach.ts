import "server-only";

import { openai } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import * as z from "zod";

import type { WorkoutPlanExercise } from "@/db/schema";
import { buildAnalytics } from "@/lib/analytics";
import { DETAILED_MUSCLE_GROUPS } from "@/lib/constants";
import {
  getRecommendationHistory,
  getSavedWorkoutPlans,
} from "@/lib/queries";
import {
  WORKOUT_TYPES,
  type CompleteWorkout,
  type RecommendationResult,
  type WorkoutType,
} from "@/lib/recommendations/types";
import { loadWorkoutRecords } from "@/lib/workout-records";

import {
  OPENAI_SETUP_ERROR,
  getOpenAIModelId,
  hasOpenAIApiKey,
} from "./config";

const recommendationOutputSchema = z.object({
  recommendations: z.array(z.string().trim().min(1)).min(1),
  reasoning: z.string().trim().min(1),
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

const completeWorkoutOutputSchema = z.object({
  estimatedDuration: z.number().int().nonnegative(),
  exercises: z.array(workoutPlanExerciseSchema).min(1),
  tips: z.array(z.string()),
});

export type TrainingContext = {
  latestDate: string | null;
  workoutCount: number;
  recentSessions: Array<{
    date: string;
    exercise: string;
    setsRepsWeight: string;
    rpe: number;
    muscleGroup: string;
  }>;
  analytics: {
    weeklyGoal: ReturnType<typeof buildAnalytics>["weeklyGoal"];
    streakWeeks: number;
    avgRpe: number;
    recovery: ReturnType<typeof buildAnalytics>["recovery"];
    imbalance: ReturnType<typeof buildAnalytics>["imbalance"];
    personalRecords: ReturnType<typeof buildAnalytics>["personalRecords"];
    undertrainedExercises: string[];
    topExercises: ReturnType<typeof buildAnalytics>["topExercises"];
    fatigue: ReturnType<typeof buildAnalytics>["fatigue"];
  };
  savedPlans: Array<{
    id: number;
    title: string;
    workoutType: string;
    durationMinutes: number;
  }>;
  recommendationHistory: Array<{
    recommendationType: string;
    recommendations: string[];
    reasoning: string;
  }>;
};

function requireOpenAI() {
  if (!hasOpenAIApiKey()) {
    throw new Error(OPENAI_SETUP_ERROR);
  }
}

function coachModel() {
  return openai(getOpenAIModelId());
}

function planVolume(exercises: WorkoutPlanExercise[]): number {
  return exercises.reduce(
    (sum, exercise) => sum + exercise.sets * exercise.reps * exercise.weight,
    0,
  );
}

export async function buildTrainingContext(): Promise<TrainingContext> {
  const [workouts, plans, history] = await Promise.all([
    loadWorkoutRecords(),
    getSavedWorkoutPlans(),
    getRecommendationHistory(),
  ]);
  const snapshot = buildAnalytics(workouts);

  return {
    latestDate: snapshot.latestDate,
    workoutCount: workouts.length,
    recentSessions: [...workouts]
      .sort((a, b) => {
        if (a.date === b.date) {
          return (b.id ?? 0) - (a.id ?? 0);
        }
        return a.date < b.date ? 1 : -1;
      })
      .slice(0, 24)
      .map((workout) => ({
        date: workout.date,
        exercise: workout.exercise,
        setsRepsWeight: workout.setsRepsWeight,
        rpe: workout.rpe,
        muscleGroup: workout.muscleGroup,
      })),
    analytics: {
      weeklyGoal: snapshot.weeklyGoal,
      streakWeeks: snapshot.streakWeeks,
      avgRpe: snapshot.avgRpe,
      recovery: snapshot.recovery,
      imbalance: snapshot.imbalance,
      personalRecords: snapshot.personalRecords.slice(0, 12),
      undertrainedExercises: snapshot.undertrainedExercises,
      topExercises: snapshot.topExercises.slice(0, 10),
      fatigue: snapshot.fatigue,
    },
    savedPlans: plans.slice(0, 8).map((plan) => ({
      id: plan.id,
      title: plan.title,
      workoutType: plan.workoutType,
      durationMinutes: plan.durationMinutes,
    })),
    recommendationHistory: history.slice(0, 6).map((entry) => ({
      recommendationType: entry.recommendationType,
      recommendations: entry.recommendations,
      reasoning: entry.reasoning,
    })),
  };
}

const COACH_INSTRUCTIONS = `You are gymnote+ AI Coach, a practical strength-training assistant.
Use only the supplied training history and analytics. The analytics clock is the latest workout date, not today.
Prefer exercises the athlete already logs when they fit the request, and introduce a small number of new lifts when they close a gap.
Use the app's muscle groups: ${DETAILED_MUSCLE_GROUPS.join(", ")}.
Workout logging uses sets x reps x weight notation such as 3x10x80kg, 3xfailure, 3x10/side, BW, or Rest Day 0.
Bodyweight load is 0. Do not invent medical advice.`;

export async function generateCoachRecommendations(
  count: number,
): Promise<RecommendationResult> {
  requireOpenAI();
  const safeCount = Math.min(10, Math.max(3, Math.round(count)));
  const context = await buildTrainingContext();

  const { output } = await generateText({
    model: coachModel(),
    output: Output.object({ schema: recommendationOutputSchema }),
    instructions: COACH_INSTRUCTIONS,
    prompt: `Recommend the next ${safeCount} exercises for this athlete.
Return exactly ${safeCount} ranked exercise names and a short reasoning paragraph grounded in recovery, muscle balance, recent sessions, and personal records.

Training context:
${JSON.stringify(context)}`,
  });

  if (!output) {
    throw new Error("OpenAI did not return exercise recommendations.");
  }

  return {
    type: "OpenAI Coach",
    recommendations: output.recommendations.slice(0, safeCount),
    reasoning: output.reasoning,
  };
}

export async function generateCoachCompleteWorkout(
  workoutType: WorkoutType,
  durationMinutes: number,
): Promise<CompleteWorkout> {
  requireOpenAI();
  if (!WORKOUT_TYPES.includes(workoutType)) {
    throw new Error("Unknown workout type.");
  }

  const duration = Math.min(120, Math.max(30, Math.round(durationMinutes)));
  const context = await buildTrainingContext();

  const { output } = await generateText({
    model: coachModel(),
    output: Output.object({ schema: completeWorkoutOutputSchema }),
    instructions: COACH_INSTRUCTIONS,
    prompt: `Build a complete ${workoutType.replaceAll("_", " ")} workout that should take about ${duration} minutes.
Choose sets, reps, weights, rest, and RPE from the athlete's history when possible. Weights are in the same units already logged.
Include 4 to 8 exercises unless the requested duration is short. Keep estimatedDuration close to ${duration}.

Training context:
${JSON.stringify(context)}`,
  });

  if (!output) {
    throw new Error("OpenAI did not return a complete workout.");
  }

  return {
    workoutType,
    durationMinutes: duration,
    estimatedDuration: output.estimatedDuration || duration,
    totalVolume: planVolume(output.exercises),
    exercises: output.exercises,
    tips: output.tips,
  };
}
