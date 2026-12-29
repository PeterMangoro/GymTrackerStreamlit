import { HIGH_RPE_THRESHOLD } from "@/lib/constants";
import {
  enrichWorkouts,
  isRestOrRecovery,
  type EnrichedWorkout,
  type WorkoutRecord,
} from "@/lib/data-processing";
import { addDays, diffDays, isoWeekKey, parseIsoDate } from "@/lib/dates";

import type { ContextFeatures, RecoveryStatus } from "./types";

export const EXERCISE_CATEGORIES = {
  compound: ["squat", "deadlift", "bench", "press", "row", "pull"],
  isolation: ["curl", "extension", "fly", "raise"],
  upper_body: ["bench", "press", "curl", "row", "pull", "fly"],
  lower_body: ["squat", "deadlift", "lunge", "press"],
  push: ["bench", "press", "extension", "fly"],
  pull: ["row", "curl", "pull", "lat"],
} as const;

const EMBEDDING_MUSCLES = [
  "Back",
  "Chest",
  "Shoulders",
  "Arms",
  "Legs",
  "Recovery",
] as const;

export function sortWorkouts(workouts: WorkoutRecord[]): EnrichedWorkout[] {
  return enrichWorkouts(workouts).sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) {
      return byDate;
    }
    return (a.id ?? 0) - (b.id ?? 0);
  });
}

export function latestWorkoutDate(workouts: WorkoutRecord[]): string | null {
  if (workouts.length === 0) {
    return null;
  }
  return sortWorkouts(workouts).at(-1)?.date ?? null;
}

export function sessionAverageReps(workout: EnrichedWorkout): number {
  const totalSets = workout.parsedSets.reduce((sum, set) => sum + set.sets, 0);
  if (totalSets <= 0) {
    return 0;
  }
  return workout.totalReps / totalSets;
}

export function assessRecoveryStatus(
  recent: Array<{ rpe: number }>,
): RecoveryStatus {
  if (recent.length === 0) {
    return "ready";
  }
  const highRpeCount = recent.filter((row) => row.rpe > HIGH_RPE_THRESHOLD).length;
  if (highRpeCount >= 3) {
    return "needs_rest";
  }
  if (highRpeCount >= 2) {
    return "light_workout";
  }
  return "ready";
}

export function createContextFeatures(
  workouts: WorkoutRecord[],
  targetDate?: string | null,
): ContextFeatures {
  const rows = sortWorkouts(workouts);
  const clock = targetDate ?? latestWorkoutDate(workouts);
  const recent = clock
    ? rows.filter((row) => row.date <= clock).slice(-5)
    : rows.slice(-5);

  if (recent.length === 0 || !clock) {
    return {
      lastWorkoutMuscleGroup: null,
      lastWorkoutRpe: 0,
      lastWorkoutVolume: 0,
      daysSinceLastWorkout: 999,
      recentMuscleGroupFrequency: {},
      recoveryStatus: "ready",
    };
  }

  const last = recent[recent.length - 1];
  const frequency: Record<string, number> = {};
  for (const row of recent) {
    frequency[row.muscleGroup] = (frequency[row.muscleGroup] ?? 0) + 1;
  }

  return {
    lastWorkoutMuscleGroup: last.muscleGroup,
    lastWorkoutRpe: last.rpe,
    lastWorkoutVolume: last.totalVolume,
    daysSinceLastWorkout: diffDays(clock, last.date),
    recentMuscleGroupFrequency: frequency,
    recoveryStatus: assessRecoveryStatus(recent),
  };
}

export function getRecentExercises(
  workouts: WorkoutRecord[],
  days = 7,
): string[] {
  const latest = latestWorkoutDate(workouts);
  if (!latest) {
    return [];
  }
  const cutoff = addDays(latest, -days);
  const seen = new Set<string>();
  const recent: string[] = [];
  for (const row of sortWorkouts(workouts)) {
    if (row.date < cutoff || isRestOrRecovery(row)) {
      continue;
    }
    if (!seen.has(row.exercise)) {
      seen.add(row.exercise);
      recent.push(row.exercise);
    }
  }
  return recent;
}

export function getRecentExerciseSequence(
  workouts: WorkoutRecord[],
  limit = 5,
): string[] {
  return sortWorkouts(workouts)
    .filter((row) => !isRestOrRecovery(row))
    .slice(-limit)
    .map((row) => row.exercise);
}

export function createExerciseEmbeddings(
  workouts: WorkoutRecord[],
): Record<string, number[]> {
  const rows = sortWorkouts(workouts);
  const embeddings: Record<string, number[]> = {};

  for (const exercise of [...new Set(rows.map((row) => row.exercise))]) {
    const exerciseLower = exercise.toLowerCase();
    const embedding = Object.values(EXERCISE_CATEGORIES).map((keywords) =>
      keywords.some((keyword) => exerciseLower.includes(keyword)) ? 1 : 0,
    );
    const muscle =
      rows.find((row) => row.exercise === exercise)?.muscleGroup ?? "";
    for (const group of EMBEDDING_MUSCLES) {
      embedding.push(muscle.includes(group) ? 1 : 0);
    }
    embeddings[exercise] = embedding;
  }

  return embeddings;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) {
    return 0;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function stdev(values: number[]): number {
  if (values.length < 2) {
    return 0;
  }
  const avg = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function linearTrend(values: number[]): number {
  if (values.length < 2) {
    return 0;
  }
  const n = values.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) {
    return 0;
  }
  return (n * sumXY - sumX * sumY) / denom;
}

export function weekdayName(isoDate: string): string {
  return parseIsoDate(isoDate).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

export function weeklyVolumeByKey(workouts: EnrichedWorkout[]): Map<string, number> {
  const weekly = new Map<string, number>();
  for (const row of workouts) {
    const key = isoWeekKey(row.date);
    weekly.set(key, (weekly.get(key) ?? 0) + row.totalVolume);
  }
  return weekly;
}
