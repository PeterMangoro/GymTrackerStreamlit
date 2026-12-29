export const REQUIRED_COLUMNS = [
  "Date",
  "Exercise",
  "Sets x Reps x Weight",
  "RPE",
  "Muscle Group",
] as const;

export const DETAILED_MUSCLE_GROUPS = [
  "Back",
  "Biceps",
  "Calves",
  "Chest",
  "Forearms",
  "Glutes",
  "Hamstrings",
  "Legs",
  "Quads",
  "Rear Delts",
  "Recovery",
  "Shoulders",
  "Traps",
  "Triceps",
] as const;

export const MUSCLE_GROUP_MAPPING: Record<string, string> = {
  Quads: "Legs",
  Glutes: "Legs",
  Hamstrings: "Legs",
  Calves: "Legs",
  Biceps: "Arms",
  Triceps: "Arms",
  Forearms: "Arms",
  Shoulders: "Shoulders",
  "Rear Delts": "Shoulders",
  Traps: "Shoulders",
  Back: "Back",
  Chest: "Chest",
  Legs: "Legs",
  Recovery: "Recovery",
};

export const GROUPED_MUSCLE_GROUPS = [
  "Back",
  "Chest",
  "Shoulders",
  "Arms",
  "Legs",
  "Recovery",
] as const;

export const RECOVERY_BODY_GROUPS = [
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
] as const;

export const COMPOUND_LIFTS = [
  "squat",
  "bench",
  "deadlift",
  "overhead press",
  "row",
  "barbell row",
  "bench press",
  "incline",
  "press",
  "dumbbell press",
  "incline bench",
  "incline press",
] as const;

export const RPE_CATEGORIES = {
  Easy: [1, 6],
  Moderate: [7, 8],
  Hard: [9, 10],
} as const;

export const HIGH_RPE_THRESHOLD = 8.5;
export const CONSECUTIVE_HIGH_RPE_WARNING = 3;
export const HIGH_VOLUME_THRESHOLD = 40;
export const LOW_VOLUME_THRESHOLD = 10;
export const UNDERTRAINED_THRESHOLD_WEEKS = 4;
export const WEEKLY_GOAL_DAYS = 4;
export const DEFAULT_QUICK_NOTE_RPE = 8;
