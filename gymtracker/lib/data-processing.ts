import { MUSCLE_GROUP_MAPPING } from "./constants";

export type ParsedSet = {
  sets: number;
  reps: number;
  weight: number;
};

export type WorkoutRecord = {
  id?: number;
  date: string;
  exercise: string;
  setsRepsWeight: string;
  rpe: number;
  muscleGroup: string;
};

export type EnrichedWorkout = WorkoutRecord & {
  parsedSets: ParsedSet[];
  totalVolume: number;
  avgWeight: number;
  totalReps: number;
  estimated1Rm: number;
  maxWeight: number;
  maxReps: number;
  groupedMuscleGroup: string;
};

function parsePositiveInt(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) {
    return null;
  }
  return Number(value.trim());
}

function parseWeight(weightToken: string | undefined): number {
  if (!weightToken) {
    return 0;
  }

  const normalized = weightToken.trim();
  if (!normalized || /^(bw|bodyweight)$/i.test(normalized)) {
    return 0;
  }

  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : 0;
}

function parseRepsToken(repsToken: string): number | null {
  const cleaned = repsToken.trim().replace(/\/leg$/i, "");
  return parsePositiveInt(cleaned);
}

export function parseSetsRepsWeight(setsString: string | null | undefined): ParsedSet[] {
  if (setsString == null) {
    return [];
  }

  const trimmed = setsString.trim();
  if (!trimmed || trimmed === "0") {
    return [];
  }

  const parsed: ParsedSet[] = [];

  for (const rawGroup of trimmed.split(";")) {
    const setGroup = rawGroup.trim();
    if (!setGroup) {
      continue;
    }

    if (/failure/i.test(setGroup)) {
      const setsMatch = setGroup.match(/^(\d+)\s*x/i);
      parsed.push({
        sets: setsMatch ? Number(setsMatch[1]) : 1,
        reps: 0,
        weight: 0,
      });
      continue;
    }

    if (!setGroup.includes("x")) {
      continue;
    }

    const parts = setGroup.split("x").map((part) => part.trim());

    if (parts.length >= 3) {
      const sets = parsePositiveInt(parts[0]);
      const reps = parseRepsToken(parts[1]);
      if (sets == null || reps == null) {
        continue;
      }
      parsed.push({
        sets,
        reps,
        weight: parseWeight(parts.slice(2).join("x")),
      });
      continue;
    }

    if (parts.length === 2) {
      const reps = parseRepsToken(parts[0]);
      if (reps == null) {
        continue;
      }
      parsed.push({
        sets: 1,
        reps,
        weight: parseWeight(parts[1]),
      });
    }
  }

  return parsed;
}

export function calculateTotalVolume(setsData: ParsedSet[]): number {
  return setsData.reduce((total, setData) => {
    if (setData.reps <= 0) {
      return total;
    }
    return total + setData.sets * setData.reps * setData.weight;
  }, 0);
}

export function calculateAvgWeight(setsData: ParsedSet[]): number {
  let totalWeight = 0;
  let totalSets = 0;

  for (const setData of setsData) {
    if (setData.weight > 0) {
      totalWeight += setData.sets * setData.weight;
      totalSets += setData.sets;
    }
  }

  return totalSets > 0 ? totalWeight / totalSets : 0;
}

export function calculateTotalReps(setsData: ParsedSet[]): number {
  return setsData.reduce((total, setData) => {
    if (setData.reps <= 0) {
      return total;
    }
    return total + setData.sets * setData.reps;
  }, 0);
}

export function calculateEstimated1Rm(setsData: ParsedSet[]): number {
  let max1Rm = 0;

  for (const setData of setsData) {
    if (setData.reps > 0 && setData.weight > 0) {
      max1Rm = Math.max(max1Rm, setData.weight * (1 + setData.reps / 30));
    }
  }

  return max1Rm;
}

export function getMaxWeightAndReps(setsData: ParsedSet[]): {
  maxWeight: number;
  maxReps: number;
} {
  let maxWeight = 0;
  let maxReps = 0;

  for (const setData of setsData) {
    if (setData.weight > maxWeight) {
      maxWeight = setData.weight;
      maxReps = setData.reps;
    } else if (setData.weight === maxWeight) {
      maxReps = Math.max(maxReps, setData.reps);
    }
  }

  return { maxWeight, maxReps };
}

export function expandMuscleGroups(muscleGroup: string): string[] {
  if (!muscleGroup.includes("/")) {
    return [muscleGroup];
  }

  if (muscleGroup.includes("(") && muscleGroup.includes(")")) {
    const start = muscleGroup.indexOf("(") + 1;
    const end = muscleGroup.indexOf(")");
    return muscleGroup
      .slice(start, end)
      .split("/")
      .map((group) => group.trim())
      .filter(Boolean);
  }

  return muscleGroup
    .split("/")
    .map((group) => group.trim())
    .filter(Boolean);
}

export function groupedMuscleGroup(muscleGroup: string): string {
  return MUSCLE_GROUP_MAPPING[muscleGroup] ?? muscleGroup;
}

export function enrichWorkout(workout: WorkoutRecord): EnrichedWorkout {
  const parsedSets = parseSetsRepsWeight(workout.setsRepsWeight);
  const { maxWeight, maxReps } = getMaxWeightAndReps(parsedSets);

  return {
    ...workout,
    parsedSets,
    totalVolume: calculateTotalVolume(parsedSets),
    avgWeight: calculateAvgWeight(parsedSets),
    totalReps: calculateTotalReps(parsedSets),
    estimated1Rm: calculateEstimated1Rm(parsedSets),
    maxWeight,
    maxReps,
    groupedMuscleGroup: groupedMuscleGroup(workout.muscleGroup),
  };
}

export function enrichWorkouts(workouts: WorkoutRecord[]): EnrichedWorkout[] {
  return workouts.map(enrichWorkout);
}

export function expandCompoundMuscleGroups(
  workouts: EnrichedWorkout[],
): EnrichedWorkout[] {
  return workouts.flatMap((workout) =>
    expandMuscleGroups(workout.muscleGroup).map((muscleGroup) => ({
      ...workout,
      muscleGroup,
      groupedMuscleGroup: groupedMuscleGroup(muscleGroup),
    })),
  );
}

export function isRestOrRecovery(workout: Pick<WorkoutRecord, "exercise" | "muscleGroup">): boolean {
  return (
    workout.muscleGroup === "Recovery" ||
    /^rest day$/i.test(workout.exercise.trim())
  );
}
