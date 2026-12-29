import { isRestOrRecovery, type WorkoutRecord } from "@/lib/data-processing";
import { eachDateInclusive, isoWeekStart } from "@/lib/dates";

import { latestWorkoutDate, sortWorkouts, weekdayName } from "./features";

const DAY_ORDER = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function trainingPatternCharts(workouts: WorkoutRecord[]) {
  const rows = sortWorkouts(workouts);
  const weekly = new Map<string, number>();
  for (const row of rows) {
    const week = isoWeekStart(row.date);
    weekly.set(week, (weekly.get(week) ?? 0) + row.totalVolume);
  }

  const rpeCounts = new Map<number, number>();
  for (const row of rows) {
    const bucket = Math.round(row.rpe);
    rpeCounts.set(bucket, (rpeCounts.get(bucket) ?? 0) + 1);
  }

  return {
    weeklyVolume: [...weekly.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([weekStart, volume]) => ({ weekStart, volume })),
    rpeDistribution: [...rpeCounts.entries()]
      .sort(([a], [b]) => a - b)
      .map(([rpe, count]) => ({ name: String(rpe), count })),
  };
}

export function exercisePreferenceCharts(workouts: WorkoutRecord[]) {
  const rows = sortWorkouts(workouts);
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.exercise, (counts.get(row.exercise) ?? 0) + 1);
  }
  const topExercises = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  const monthly = new Map<string, Set<string>>();
  for (const row of rows) {
    const month = row.date.slice(0, 7);
    const set = monthly.get(month) ?? new Set<string>();
    set.add(row.exercise);
    monthly.set(month, set);
  }

  return {
    topExercises,
    monthlyVariety: [...monthly.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, exercises]) => ({
        date: month,
        count: exercises.size,
      })),
  };
}

export function muscleBalanceCharts(workouts: WorkoutRecord[]) {
  const rows = sortWorkouts(workouts);
  const volume = new Map<string, number>();
  const frequency = new Map<string, number>();
  for (const row of rows) {
    volume.set(row.muscleGroup, (volume.get(row.muscleGroup) ?? 0) + row.totalVolume);
    frequency.set(row.muscleGroup, (frequency.get(row.muscleGroup) ?? 0) + 1);
  }

  return {
    volume: [...volume.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, volume: value })),
    frequency: [...frequency.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count })),
  };
}

export function workoutSequenceStats(workouts: WorkoutRecord[]) {
  const rows = sortWorkouts(workouts);
  const byDay = new Map<string, number>(DAY_ORDER.map((day) => [day, 0]));
  const trainingDates = new Set<string>();

  for (const row of rows) {
    if (isRestOrRecovery(row)) {
      continue;
    }
    trainingDates.add(row.date);
    const day = weekdayName(row.date);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }

  const latest = latestWorkoutDate(workouts);
  const earliest = rows[0]?.date ?? latest;
  const span =
    earliest && latest ? eachDateInclusive(earliest, latest) : [];
  const workoutDays = trainingDates.size;
  const restDays = Math.max(0, span.length - workoutDays);

  return {
    byDay: DAY_ORDER.map((name) => ({ name, count: byDay.get(name) ?? 0 })),
    workoutDays,
    restDays,
    workoutFrequency: span.length > 0 ? workoutDays / span.length : 0,
  };
}
