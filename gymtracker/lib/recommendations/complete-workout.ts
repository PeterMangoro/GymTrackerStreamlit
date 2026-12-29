import type { WorkoutPlanExercise } from "@/db/schema";
import { isRestOrRecovery, type WorkoutRecord } from "@/lib/data-processing";
import { diffDays } from "@/lib/dates";

import {
  assessRecoveryStatus,
  mean,
  sessionAverageReps,
  sortWorkouts,
} from "./features";
import type {
  CompleteWorkout,
  ExerciseStats,
  RecoveryStatus,
  WorkoutType,
} from "./types";

type WorkoutStructure = {
  muscleGroups: string[];
  exercisesPerGroup: number;
  totalExercises: number;
  setsPerExercise: number;
  restTime: number;
};

type RecentContext = {
  lastWorkoutDate: string | null;
  daysSinceLast: number;
  recentMuscleGroups: string[];
  recentRpeAvg: number;
  recentVolumeAvg: number;
  recoveryStatus: RecoveryStatus;
};

const STRUCTURES: Record<WorkoutType, WorkoutStructure> = {
  balanced: {
    muscleGroups: ["Chest", "Back", "Legs", "Shoulders", "Arms"],
    exercisesPerGroup: 1,
    totalExercises: 5,
    setsPerExercise: 3,
    restTime: 90,
  },
  upper_body: {
    muscleGroups: ["Chest", "Back", "Shoulders", "Arms"],
    exercisesPerGroup: 2,
    totalExercises: 8,
    setsPerExercise: 3,
    restTime: 90,
  },
  lower_body: {
    muscleGroups: ["Legs", "Glutes", "Hamstrings", "Quads"],
    exercisesPerGroup: 2,
    totalExercises: 8,
    setsPerExercise: 3,
    restTime: 120,
  },
  push: {
    muscleGroups: ["Chest", "Shoulders", "Triceps"],
    exercisesPerGroup: 2,
    totalExercises: 6,
    setsPerExercise: 3,
    restTime: 90,
  },
  pull: {
    muscleGroups: ["Back", "Biceps", "Rear Delts"],
    exercisesPerGroup: 2,
    totalExercises: 6,
    setsPerExercise: 3,
    restTime: 90,
  },
  cardio: {
    muscleGroups: ["Legs", "Cardio"],
    exercisesPerGroup: 1,
    totalExercises: 4,
    setsPerExercise: 1,
    restTime: 30,
  },
};

export function buildExerciseDatabase(
  workouts: WorkoutRecord[],
): Record<string, ExerciseStats> {
  const rows = sortWorkouts(workouts).filter((row) => !isRestOrRecovery(row));
  const database: Record<string, ExerciseStats> = {};

  for (const exercise of [...new Set(rows.map((row) => row.exercise))]) {
    const exerciseRows = rows.filter((row) => row.exercise === exercise);
    const uniqueDates = new Set(exerciseRows.map((row) => row.date)).size;
    database[exercise] = {
      avgWeight: mean(exerciseRows.map((row) => row.avgWeight)),
      maxWeight: Math.max(...exerciseRows.map((row) => row.maxWeight), 0),
      avgReps: mean(exerciseRows.map(sessionAverageReps)),
      maxReps: Math.max(...exerciseRows.map((row) => row.maxReps), 0),
      avgSets: uniqueDates > 0 ? exerciseRows.length / uniqueDates : 0,
      muscleGroup: exerciseRows[0]?.muscleGroup ?? "",
      recentRpe: mean(exerciseRows.slice(-3).map((row) => row.rpe)),
      progressionRate: progressionRate(exerciseRows.map((row) => row.avgWeight)),
      frequency: exerciseRows.length,
      lastPerformed: exerciseRows.at(-1)?.date ?? "",
    };
  }

  return database;
}

function progressionRate(weights: number[]): number {
  if (weights.length < 2) {
    return 0;
  }
  return Math.max(0, (weights[weights.length - 1] - weights[0]) / weights.length);
}

function workoutStructure(
  workoutType: WorkoutType,
  durationMinutes: number,
): WorkoutStructure {
  const base = { ...STRUCTURES[workoutType] };
  if (durationMinutes < 45) {
    base.totalExercises = Math.max(3, base.totalExercises - 2);
    base.setsPerExercise = Math.max(2, base.setsPerExercise - 1);
  } else if (durationMinutes > 90) {
    base.totalExercises += 2;
    base.setsPerExercise += 1;
  }
  return base;
}

function recentContext(workouts: WorkoutRecord[]): RecentContext {
  const rows = sortWorkouts(workouts);
  const recent = rows.slice(-5);
  const last = recent.at(-1);
  const trainingDates = [
    ...new Set(rows.filter((row) => !isRestOrRecovery(row)).map((row) => row.date)),
  ].sort();
  const daysSinceLast =
    trainingDates.length >= 2
      ? diffDays(
          trainingDates[trainingDates.length - 1],
          trainingDates[trainingDates.length - 2],
        )
      : trainingDates.length === 1
        ? 0
        : 7;

  return {
    lastWorkoutDate: last?.date ?? null,
    daysSinceLast,
    recentMuscleGroups: recent.map((row) => row.muscleGroup),
    recentRpeAvg: recent.length ? mean(recent.map((row) => row.rpe)) : 7,
    recentVolumeAvg: recent.length ? mean(recent.map((row) => row.totalVolume)) : 1000,
    recoveryStatus: assessRecoveryStatus(recent),
  };
}

function matchesMuscleGroup(stats: ExerciseStats, muscleGroup: string): boolean {
  return (
    stats.muscleGroup === muscleGroup || stats.muscleGroup.includes(muscleGroup)
  );
}

function selectExercises(
  database: Record<string, ExerciseStats>,
  structure: WorkoutStructure,
): string[] {
  const selected: string[] = [];
  const byGroup = new Map<string, string[]>();

  for (const [exercise, stats] of Object.entries(database)) {
    for (const group of structure.muscleGroups) {
      if (!matchesMuscleGroup(stats, group)) {
        continue;
      }
      const list = byGroup.get(group) ?? [];
      list.push(exercise);
      byGroup.set(group, list);
    }
  }

  for (const muscleGroup of structure.muscleGroups) {
    const available = [...(byGroup.get(muscleGroup) ?? [])].sort((a, b) => {
      const freq = database[b].frequency - database[a].frequency;
      if (freq !== 0) {
        return freq;
      }
      return database[b].lastPerformed.localeCompare(database[a].lastPerformed);
    });
    for (let i = 0; i < Math.min(structure.exercisesPerGroup, available.length); i += 1) {
      if (
        selected.length < structure.totalExercises &&
        !selected.includes(available[i])
      ) {
        selected.push(available[i]);
      }
    }
  }

  while (selected.length < structure.totalExercises) {
    const remaining = Object.keys(database)
      .filter((exercise) => !selected.includes(exercise))
      .sort((a, b) => database[b].frequency - database[a].frequency);
    if (remaining.length === 0) {
      break;
    }
    selected.push(remaining[0]);
  }

  return selected;
}

function intensityMultiplier(context: RecentContext): number {
  if (context.recoveryStatus === "needs_rest") {
    return 0.7;
  }
  if (context.recoveryStatus === "light_workout") {
    return 0.85;
  }
  if (context.daysSinceLast > 3) {
    return 1.1;
  }
  return 1;
}

function calculateSets(stats: ExerciseStats, context: RecentContext): number {
  let sets = 3;
  if (stats.frequency > 10) {
    sets += 1;
  }
  if (context.recoveryStatus === "needs_rest") {
    sets = Math.max(2, sets - 1);
  } else if (context.recoveryStatus === "light_workout") {
    sets = Math.max(2, sets);
  }
  return sets;
}

export function targetRepsForExercise(
  exercise: string,
  avgReps: number,
  recoveryStatus: RecoveryStatus,
): number {
  const name = exercise.toLowerCase();
  let reps = avgReps === 0 ? 10 : avgReps;
  if (name.includes("squat") || name.includes("deadlift")) {
    reps = Math.max(5, Math.min(8, reps));
  } else if (name.includes("curl") || name.includes("extension")) {
    reps = Math.max(8, Math.min(15, reps));
  } else {
    reps = Math.max(6, Math.min(12, reps));
  }
  if (recoveryStatus === "needs_rest") {
    reps = Math.min(15, reps + 2);
  } else if (recoveryStatus === "light_workout") {
    reps = Math.min(12, reps + 1);
  }
  return Math.round(reps);
}

function calculateWeight(
  stats: ExerciseStats,
  intensity: number,
): number {
  let avgWeight = stats.avgWeight;
  if (avgWeight === 0) {
    avgWeight = stats.maxWeight * 0.7;
  }
  let target = avgWeight * 0.8 * intensity;
  target = Math.min(target, stats.maxWeight * 0.9 || target);
  target = Math.round(target / 5) * 5;
  return Math.max(5, target);
}

function calculateRest(exercise: string, context: RecentContext): number {
  const name = exercise.toLowerCase();
  let rest = 90;
  if (name.includes("squat") || name.includes("deadlift")) {
    rest = 120;
  } else if (name.includes("curl") || name.includes("extension")) {
    rest = 60;
  }
  if (context.recoveryStatus === "needs_rest") {
    rest += 30;
  } else if (context.recoveryStatus === "light_workout") {
    rest += 15;
  }
  return rest;
}

function rpeTarget(context: RecentContext): number {
  if (context.recoveryStatus === "needs_rest") {
    return 6;
  }
  if (context.recoveryStatus === "light_workout") {
    return 7;
  }
  if (context.daysSinceLast > 3) {
    return 8;
  }
  return 7.5;
}

function exerciseNotes(
  stats: ExerciseStats,
  context: RecentContext,
): string {
  const notes: string[] = [];
  if (stats.progressionRate > 0) {
    notes.push("Great progression! Keep increasing weight gradually.");
  }
  if (stats.frequency > 15) {
    notes.push("You're very familiar with this exercise.");
  } else if (stats.frequency < 5) {
    notes.push("Consider adding this exercise more often.");
  }
  if (context.recoveryStatus === "needs_rest") {
    notes.push("Focus on form over intensity today.");
  } else if (context.recoveryStatus === "light_workout") {
    notes.push("Moderate intensity - listen to your body.");
  }
  if (stats.recentRpe > 8.5) {
    notes.push("You've been pushing hard recently - good work!");
  }
  return notes.join(" | ") || "Focus on proper form and controlled movement.";
}

function workoutTips(workoutType: WorkoutType, context: RecentContext): string[] {
  const tips = [
    "Warm up for 5-10 minutes before starting",
    "Focus on proper form over heavy weights",
  ];
  if (context.recoveryStatus === "needs_rest") {
    tips.push("Today is a recovery day - lighter weights, higher reps");
    tips.push("Consider adding stretching or mobility work");
  } else if (context.recoveryStatus === "light_workout") {
    tips.push("Moderate intensity - you're still recovering");
  }
  if (workoutType === "upper_body") {
    tips.push("Start with compound movements (bench, rows)");
    tips.push("Finish with isolation exercises (curls, extensions)");
  } else if (workoutType === "lower_body") {
    tips.push("Start with squats or deadlifts");
    tips.push("Use longer rest periods between heavy sets");
  } else if (workoutType === "balanced") {
    tips.push("Alternate between push and pull movements");
    tips.push("Include both compound and isolation exercises");
  }
  if (context.daysSinceLast > 3) {
    tips.push("You're well-rested - you can push harder today");
  } else if (context.daysSinceLast < 2) {
    tips.push("Short rest between workouts - moderate intensity");
  }
  return tips;
}

export function recommendCompleteWorkout(
  workouts: WorkoutRecord[],
  workoutType: WorkoutType = "balanced",
  durationMinutes = 60,
): CompleteWorkout {
  const database = buildExerciseDatabase(workouts);
  const structure = workoutStructure(workoutType, durationMinutes);
  const context = recentContext(workouts);
  const selected = selectExercises(database, structure);
  const intensity = intensityMultiplier(context);
  const exercises: WorkoutPlanExercise[] = [];

  for (const exercise of selected) {
    const stats = database[exercise];
    if (!stats) {
      continue;
    }
    exercises.push({
      exercise,
      muscleGroup: stats.muscleGroup,
      sets: calculateSets(stats, context),
      reps: targetRepsForExercise(exercise, stats.avgReps, context.recoveryStatus),
      weight: calculateWeight(stats, intensity),
      restTime: calculateRest(exercise, context),
      rpeTarget: rpeTarget(context),
      notes: exerciseNotes(stats, context),
    });
  }

  let totalVolume = 0;
  let totalSeconds = 0;
  for (const exercise of exercises) {
    totalVolume += exercise.sets * exercise.reps * exercise.weight;
    totalSeconds +=
      exercise.sets * exercise.reps * 3 + exercise.sets * exercise.restTime;
  }

  return {
    workoutType,
    durationMinutes,
    estimatedDuration: Math.floor(totalSeconds / 60),
    totalVolume,
    exercises,
    tips: workoutTips(workoutType, context),
  };
}
