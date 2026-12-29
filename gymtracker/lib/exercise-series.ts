import { addDays } from "./dates";
import {
  enrichWorkouts,
  isRestOrRecovery,
  type EnrichedWorkout,
  type WorkoutRecord,
} from "./data-processing";

export const TIMEFRAMES = ["1M", "3M", "6M", "1Y", "All"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export const EXERCISE_METRICS = [
  "PR",
  "1RM",
  "Weight vs Reps",
  "Volume",
  "Reps",
] as const;
export type ExerciseMetric = (typeof EXERCISE_METRICS)[number];

const TIMEFRAME_DAYS: Record<Exclude<Timeframe, "All">, number> = {
  "1M": 30,
  "3M": 90,
  "6M": 180,
  "1Y": 365,
};

export type ExerciseSession = {
  id?: number;
  date: string;
  exercise: string;
  avgWeight: number;
  maxWeight: number;
  estimated1Rm: number;
  totalVolume: number;
  totalReps: number;
  rpe: number;
};

export function timeframeStart(
  latestDate: string | null,
  timeframe: Timeframe,
): string | null {
  if (!latestDate || timeframe === "All") {
    return null;
  }
  return addDays(latestDate, 1 - TIMEFRAME_DAYS[timeframe]);
}

export function inTimeframe(
  date: string,
  latestDate: string | null,
  timeframe: Timeframe,
): boolean {
  const start = timeframeStart(latestDate, timeframe);
  if (!start || !latestDate) {
    return true;
  }
  return date >= start && date <= latestDate;
}

export function listExercises(workouts: WorkoutRecord[]): string[] {
  return [...new Set(workouts.map((workout) => workout.exercise))].sort((a, b) =>
    a.localeCompare(b),
  );
}

export function defaultExercise(workouts: WorkoutRecord[]): string {
  const exercises = listExercises(workouts);
  return (
    exercises.find(
      (exercise) =>
        !isRestOrRecovery({ exercise, muscleGroup: "" }) &&
        !/^rest day$/i.test(exercise.trim()),
    ) ??
    exercises[0] ??
    ""
  );
}

export function toExerciseSessions(
  workouts: WorkoutRecord[],
  exercise: string,
): ExerciseSession[] {
  return enrichWorkouts(workouts)
    .filter((workout) => workout.exercise === exercise)
    .map((workout) => ({
      id: workout.id,
      date: workout.date,
      exercise: workout.exercise,
      avgWeight: workout.avgWeight,
      maxWeight: workout.maxWeight,
      estimated1Rm: workout.estimated1Rm,
      totalVolume: workout.totalVolume,
      totalReps: workout.totalReps,
      rpe: workout.rpe,
    }));
}

export function metricValue(
  session: ExerciseSession,
  metric: ExerciseMetric,
): number {
  if (metric === "PR") {
    return session.maxWeight;
  }
  if (metric === "1RM") {
    return session.estimated1Rm;
  }
  if (metric === "Volume") {
    return session.totalVolume;
  }
  if (metric === "Reps" || metric === "Weight vs Reps") {
    return session.totalReps;
  }
  return session.avgWeight;
}

export function metricDelta(values: number[]): number | null {
  if (values.length < 2) {
    return null;
  }
  return values[values.length - 1] - values[0];
}

export function summarizeSessions(sessions: ExerciseSession[]) {
  if (sessions.length === 0) {
    return {
      sessions: 0,
      avgRpe: 0,
      maxWeight: 0,
      totalVolume: 0,
    };
  }

  return {
    sessions: sessions.length,
    avgRpe: sessions.reduce((sum, session) => sum + session.rpe, 0) / sessions.length,
    maxWeight: Math.max(...sessions.map((session) => session.maxWeight)),
    totalVolume: sessions.reduce((sum, session) => sum + session.totalVolume, 0),
  };
}

export type DailyProgressPoint = {
  date: string;
  volume: number;
  rpe: number;
  avgWeight: number;
  sessions: number;
};

export function dailyProgress(
  workouts: EnrichedWorkout[],
): DailyProgressPoint[] {
  const byDate = new Map<
    string,
    { volume: number; rpeTotal: number; weightTotal: number; sessions: number }
  >();

  for (const workout of workouts) {
    const current = byDate.get(workout.date) ?? {
      volume: 0,
      rpeTotal: 0,
      weightTotal: 0,
      sessions: 0,
    };
    current.volume += workout.totalVolume;
    current.rpeTotal += workout.rpe;
    current.weightTotal += workout.avgWeight;
    current.sessions += 1;
    byDate.set(workout.date, current);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({
      date,
      volume: value.volume,
      rpe: value.rpeTotal / value.sessions,
      avgWeight: value.weightTotal / value.sessions,
      sessions: value.sessions,
    }));
}
