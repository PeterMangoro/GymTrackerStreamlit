import type { Workout } from "@/db/schema";
import type { WorkoutRecord } from "@/lib/data-processing";
import { getWorkouts, getWorkoutsFresh } from "@/lib/queries";

export function toWorkoutRecord(row: Workout): WorkoutRecord {
  return {
    id: row.id,
    date: row.date,
    exercise: row.exercise,
    setsRepsWeight: row.setsRepsWeight,
    rpe: row.rpe,
    muscleGroup: row.muscleGroup,
  };
}

export async function loadWorkoutRecords(): Promise<WorkoutRecord[]> {
  const rows = await getWorkouts();
  return rows.map(toWorkoutRecord);
}

export async function loadWorkoutRecordsFresh(): Promise<WorkoutRecord[]> {
  const rows = await getWorkoutsFresh();
  return rows.map(toWorkoutRecord);
}
