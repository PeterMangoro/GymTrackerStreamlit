import {
  CONSECUTIVE_HIGH_RPE_WARNING,
  HIGH_RPE_THRESHOLD,
  HIGH_VOLUME_THRESHOLD,
  LOW_VOLUME_THRESHOLD,
  RECOVERY_BODY_GROUPS,
  UNDERTRAINED_THRESHOLD_WEEKS,
  WEEKLY_GOAL_DAYS,
} from "./constants";
import {
  addDays,
  diffDays,
  eachDateInclusive,
  isoWeekKey,
  isoWeekStart,
} from "./dates";
import {
  enrichWorkouts,
  expandCompoundMuscleGroups,
  isRestOrRecovery,
  type EnrichedWorkout,
  type WorkoutRecord,
} from "./data-processing";

export type RecoveryStatus = "ready" | "recovering" | "trained_today";

export type MuscleRecovery = {
  muscleGroup: (typeof RECOVERY_BODY_GROUPS)[number];
  status: RecoveryStatus;
  lastTrainedDate: string | null;
  daysSince: number | null;
  lastRpe: number | null;
};

export type NamedCount = {
  name: string;
  count: number;
};

export type VolumeShare = {
  muscleGroup: string;
  volume: number;
  percentage: number;
  remark: string;
};

export type PersonalRecord = {
  exercise: string;
  weight: number;
  maxReps: number;
  score: number;
};

export type HeatmapDay = {
  date: string;
  workouts: number;
  volume: number;
};

export type AnalyticsSnapshot = {
  latestDate: string | null;
  earliestDate: string | null;
  workoutDays: number;
  avgWorkoutsPerDay: number;
  muscleGroupsPerWeek: number;
  avgRpe: number;
  weeklyGoal: {
    targetDays: number;
    completedDays: number;
    weekStart: string | null;
    met: boolean;
  };
  streakWeeks: number;
  recentWorkouts: EnrichedWorkout[];
  radar: {
    grouped: NamedCount[];
    detailed: NamedCount[];
  };
  recovery: MuscleRecovery[];
  heatmap: HeatmapDay[];
  imbalance: VolumeShare[];
  topExercises: NamedCount[];
  undertrainedExercises: string[];
  personalRecords: PersonalRecord[];
  weeklyVolume: Array<{ weekStart: string; muscleGroup: string; volume: number }>;
  weeklyRpe: Array<{ weekStart: string; rpe: number }>;
  intensityZones: NamedCount[];
  fatigue: {
    maxConsecutiveHighRpe: number;
    warning: "ok" | "streak" | "recovery";
    recentRpe: Array<{ date: string; exercise: string; rpe: number }>;
  };
};

function sortWorkouts(workouts: WorkoutRecord[]): WorkoutRecord[] {
  return [...workouts].sort((a, b) => {
    if (a.date === b.date) {
      return (a.id ?? 0) - (b.id ?? 0);
    }
    return a.date < b.date ? -1 : 1;
  });
}

function countBy(values: string[]): NamedCount[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function categorizeRpe(rpe: number): string {
  if (rpe < 7) {
    return "Easy (<7)";
  }
  if (rpe <= 8) {
    return "Moderate (7-8)";
  }
  return "Hard (>8)";
}

function imbalanceRemark(percentage: number): string {
  if (percentage > HIGH_VOLUME_THRESHOLD) {
    return "Very high training volume";
  }
  if (percentage < LOW_VOLUME_THRESHOLD) {
    return "Low training volume";
  }
  if (percentage > 25) {
    return "Good training volume";
  }
  return "Balanced training volume";
}

function trainingDays(workouts: EnrichedWorkout[]): string[] {
  return [
    ...new Set(
      workouts.filter((workout) => !isRestOrRecovery(workout)).map((workout) => workout.date),
    ),
  ].sort();
}

function weeklyGoalForDate(
  days: string[],
  latestDate: string,
): AnalyticsSnapshot["weeklyGoal"] {
  const weekStart = isoWeekStart(latestDate);
  const weekKey = isoWeekKey(latestDate);
  const completedDays = days.filter((day) => isoWeekKey(day) === weekKey).length;

  return {
    targetDays: WEEKLY_GOAL_DAYS,
    completedDays,
    weekStart,
    met: completedDays >= WEEKLY_GOAL_DAYS,
  };
}

function computeStreak(days: string[], latestDate: string): number {
  const daysByWeek = new Map<string, number>();
  for (const day of days) {
    const key = isoWeekKey(day);
    daysByWeek.set(key, (daysByWeek.get(key) ?? 0) + 1);
  }

  let cursor = isoWeekStart(latestDate);
  if ((daysByWeek.get(isoWeekKey(cursor)) ?? 0) < WEEKLY_GOAL_DAYS) {
    cursor = addDays(cursor, -7);
  }

  let streak = 0;
  while ((daysByWeek.get(isoWeekKey(cursor)) ?? 0) >= WEEKLY_GOAL_DAYS) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

function recoveryStatus(
  daysSince: number | null,
  lastRpe: number | null,
): RecoveryStatus {
  if (daysSince == null) {
    return "ready";
  }
  if (daysSince === 0) {
    return "trained_today";
  }
  if (
    daysSince <= 2 ||
    (daysSince <= 3 && lastRpe != null && lastRpe >= HIGH_RPE_THRESHOLD)
  ) {
    return "recovering";
  }
  return "ready";
}

export function buildAnalytics(workouts: WorkoutRecord[]): AnalyticsSnapshot {
  const sorted = sortWorkouts(workouts);
  const enriched = enrichWorkouts(sorted);
  const expanded = expandCompoundMuscleGroups(enriched);

  if (enriched.length === 0) {
    return {
      latestDate: null,
      earliestDate: null,
      workoutDays: 0,
      avgWorkoutsPerDay: 0,
      muscleGroupsPerWeek: 0,
      avgRpe: 0,
      weeklyGoal: {
        targetDays: WEEKLY_GOAL_DAYS,
        completedDays: 0,
        weekStart: null,
        met: false,
      },
      streakWeeks: 0,
      recentWorkouts: [],
      radar: { grouped: [], detailed: [] },
      recovery: RECOVERY_BODY_GROUPS.map((muscleGroup) => ({
        muscleGroup,
        status: "ready",
        lastTrainedDate: null,
        daysSince: null,
        lastRpe: null,
      })),
      heatmap: [],
      imbalance: [],
      topExercises: [],
      undertrainedExercises: [],
      personalRecords: [],
      weeklyVolume: [],
      weeklyRpe: [],
      intensityZones: [],
      fatigue: {
        maxConsecutiveHighRpe: 0,
        warning: "ok",
        recentRpe: [],
      },
    };
  }

  const earliestDate = enriched[0].date;
  const latestDate = enriched[enriched.length - 1].date;
  const uniqueDates = new Set(enriched.map((workout) => workout.date));
  const spanDays = diffDays(latestDate, earliestDate) + 1;
  const days = trainingDays(enriched);

  const weekMuscleCounts = new Map<string, Set<string>>();
  for (const workout of expanded) {
    const key = isoWeekKey(workout.date);
    const groups = weekMuscleCounts.get(key) ?? new Set<string>();
    groups.add(workout.muscleGroup);
    weekMuscleCounts.set(key, groups);
  }
  const muscleGroupsPerWeek =
    [...weekMuscleCounts.values()].reduce((sum, groups) => sum + groups.size, 0) /
    weekMuscleCounts.size;

  const recovery = RECOVERY_BODY_GROUPS.map((muscleGroup) => {
    const matches = expanded.filter(
      (workout) =>
        workout.groupedMuscleGroup === muscleGroup && !isRestOrRecovery(workout),
    );
    const last = matches[matches.length - 1];
    const daysSince = last ? diffDays(latestDate, last.date) : null;
    return {
      muscleGroup,
      status: recoveryStatus(daysSince, last?.rpe ?? null),
      lastTrainedDate: last?.date ?? null,
      daysSince,
      lastRpe: last?.rpe ?? null,
    };
  });

  const volumeByDate = new Map<string, { workouts: number; volume: number }>();
  for (const workout of enriched) {
    const current = volumeByDate.get(workout.date) ?? { workouts: 0, volume: 0 };
    current.workouts += isRestOrRecovery(workout) ? 0 : 1;
    current.volume += workout.totalVolume;
    volumeByDate.set(workout.date, current);
  }

  const heatmap = eachDateInclusive(earliestDate, latestDate).map((date) => ({
    date,
    workouts: volumeByDate.get(date)?.workouts ?? 0,
    volume: volumeByDate.get(date)?.volume ?? 0,
  }));

  const volumeByMuscle = new Map<string, number>();
  for (const workout of expanded) {
    volumeByMuscle.set(
      workout.muscleGroup,
      (volumeByMuscle.get(workout.muscleGroup) ?? 0) + workout.totalVolume,
    );
  }
  const totalVolume = [...volumeByMuscle.values()].reduce((sum, value) => sum + value, 0);
  const imbalance = [...volumeByMuscle.entries()]
    .map(([muscleGroup, volume]) => {
      const percentage = totalVolume > 0 ? Number(((volume / totalVolume) * 100).toFixed(1)) : 0;
      return {
        muscleGroup,
        volume,
        percentage,
        remark: imbalanceRemark(percentage),
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  const undertrainedCutoff = addDays(latestDate, -(UNDERTRAINED_THRESHOLD_WEEKS * 7));
  const recentExercises = new Set(
    enriched
      .filter((workout) => workout.date >= undertrainedCutoff)
      .map((workout) => workout.exercise),
  );
  const undertrainedExercises = [
    ...new Set(enriched.map((workout) => workout.exercise)),
  ].filter((exercise) => !recentExercises.has(exercise));

  const personalRecords: PersonalRecord[] = [];
  const exercises = [...new Set(enriched.map((workout) => workout.exercise))];
  for (const exercise of exercises) {
    const maxRepsByWeight = new Map<number, number>();
    for (const workout of enriched.filter((row) => row.exercise === exercise)) {
      for (const setData of workout.parsedSets) {
        if (setData.weight > 0 && setData.reps > 0) {
          maxRepsByWeight.set(
            setData.weight,
            Math.max(maxRepsByWeight.get(setData.weight) ?? 0, setData.reps),
          );
        }
      }
    }
    const top = [...maxRepsByWeight.entries()]
      .map(([weight, maxReps]) => ({
        exercise,
        weight,
        maxReps,
        score: weight * maxReps,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    personalRecords.push(...top);
  }
  personalRecords.sort((a, b) => b.score - a.score);

  const weeklyVolumeMap = new Map<string, number>();
  for (const workout of expanded) {
    const key = `${isoWeekStart(workout.date)}||${workout.muscleGroup}`;
    weeklyVolumeMap.set(key, (weeklyVolumeMap.get(key) ?? 0) + workout.totalVolume);
  }
  const weeklyVolume = [...weeklyVolumeMap.entries()]
    .map(([key, volume]) => {
      const [weekStart, muscleGroup] = key.split("||");
      return { weekStart, muscleGroup, volume };
    })
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart) || a.muscleGroup.localeCompare(b.muscleGroup));

  const weeklyRpeMap = new Map<string, { total: number; count: number }>();
  for (const workout of enriched) {
    const weekStart = isoWeekStart(workout.date);
    const current = weeklyRpeMap.get(weekStart) ?? { total: 0, count: 0 };
    current.total += workout.rpe;
    current.count += 1;
    weeklyRpeMap.set(weekStart, current);
  }
  const weeklyRpe = [...weeklyRpeMap.entries()]
    .map(([weekStart, value]) => ({
      weekStart,
      rpe: value.total / value.count,
    }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));

  let currentHigh = 0;
  let maxConsecutiveHighRpe = 0;
  for (const workout of enriched) {
    if (workout.rpe > HIGH_RPE_THRESHOLD) {
      currentHigh += 1;
      maxConsecutiveHighRpe = Math.max(maxConsecutiveHighRpe, currentHigh);
    } else {
      currentHigh = 0;
    }
  }

  const warning =
    maxConsecutiveHighRpe >= CONSECUTIVE_HIGH_RPE_WARNING
      ? "recovery"
      : maxConsecutiveHighRpe >= 2
        ? "streak"
        : "ok";

  return {
    latestDate,
    earliestDate,
    workoutDays: uniqueDates.size,
    avgWorkoutsPerDay: spanDays > 0 ? enriched.length / spanDays : 0,
    muscleGroupsPerWeek,
    avgRpe: enriched.reduce((sum, workout) => sum + workout.rpe, 0) / enriched.length,
    weeklyGoal: weeklyGoalForDate(days, latestDate),
    streakWeeks: computeStreak(days, latestDate),
    recentWorkouts: enriched.slice(-10),
    radar: {
      grouped: countBy(expanded.map((workout) => workout.groupedMuscleGroup)),
      detailed: countBy(expanded.map((workout) => workout.muscleGroup)),
    },
    recovery,
    heatmap,
    imbalance,
    topExercises: countBy(enriched.map((workout) => workout.exercise)).slice(0, 5),
    undertrainedExercises,
    personalRecords: personalRecords.slice(0, 10),
    weeklyVolume,
    weeklyRpe,
    intensityZones: countBy(enriched.map((workout) => categorizeRpe(workout.rpe))),
    fatigue: {
      maxConsecutiveHighRpe,
      warning,
      recentRpe: enriched.slice(-10).map((workout) => ({
        date: workout.date,
        exercise: workout.exercise,
        rpe: workout.rpe,
      })),
    },
  };
}
