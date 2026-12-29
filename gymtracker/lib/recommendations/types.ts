import type { WorkoutPlanExercise } from "@/db/schema";
import type { EnrichedWorkout, WorkoutRecord } from "@/lib/data-processing";

export const RECOMMENDATION_MODES = [
  "hybrid",
  "context_aware",
  "collaborative",
  "content",
  "sequence",
] as const;

export type RecommendationMode = (typeof RECOMMENDATION_MODES)[number];

export const WORKOUT_TYPES = [
  "balanced",
  "upper_body",
  "lower_body",
  "push",
  "pull",
  "cardio",
] as const;

export type WorkoutType = (typeof WORKOUT_TYPES)[number];

export type RecoveryStatus = "ready" | "light_workout" | "needs_rest";

export type ContextFeatures = {
  lastWorkoutMuscleGroup: string | null;
  lastWorkoutRpe: number;
  lastWorkoutVolume: number;
  daysSinceLastWorkout: number;
  recentMuscleGroupFrequency: Record<string, number>;
  recoveryStatus: RecoveryStatus;
};

export type RecommendationResult = {
  type: string;
  recommendations: string[];
  reasoning: string;
};

export type ModelPerformance = {
  totalWorkouts: number;
  uniqueExercises: number;
  muscleGroups: number;
  predictionAccuracy: number;
  modelStatus: string;
};

export type CompleteWorkout = {
  workoutType: WorkoutType;
  durationMinutes: number;
  estimatedDuration: number;
  totalVolume: number;
  exercises: WorkoutPlanExercise[];
  tips: string[];
};

export type ExerciseStats = {
  avgWeight: number;
  maxWeight: number;
  avgReps: number;
  maxReps: number;
  avgSets: number;
  muscleGroup: string;
  recentRpe: number;
  progressionRate: number;
  frequency: number;
  lastPerformed: string;
};

export type CoachSnapshot = {
  workouts: WorkoutRecord[];
  enriched: EnrichedWorkout[];
  latestDate: string | null;
};

export type SavedPlanView = {
  id: number;
  title: string;
  workoutType: string;
  durationMinutes: number;
  estimatedDuration: number;
  totalVolume: number;
  exercises: WorkoutPlanExercise[];
  tips: string[];
  createdAt: string;
};

export type HistoryView = {
  id: number;
  recommendationType: string;
  count: number;
  recommendations: string[];
  reasoning: string;
  createdAt: string;
};
