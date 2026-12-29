import {
  date,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export type WorkoutPlanExercise = {
  exercise: string;
  muscleGroup: string;
  sets: number;
  reps: number;
  weight: number;
  restTime: number;
  rpeTarget: number;
  notes: string;
};

export const workouts = pgTable("workouts", {
  id: serial("id").primaryKey(),
  date: date("date", { mode: "string" }).notNull(),
  exercise: text("exercise").notNull(),
  setsRepsWeight: text("sets_reps_weight").notNull(),
  rpe: real("rpe").notNull(),
  muscleGroup: text("muscle_group").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const savedWorkoutPlans = pgTable("saved_workout_plans", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  workoutType: text("workout_type").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  estimatedDuration: integer("estimated_duration").notNull(),
  totalVolume: real("total_volume").notNull(),
  exercises: jsonb("exercises").$type<WorkoutPlanExercise[]>().notNull(),
  tips: jsonb("tips").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const recommendationHistory = pgTable("recommendation_history", {
  id: serial("id").primaryKey(),
  recommendationType: text("recommendation_type").notNull(),
  count: integer("count").notNull(),
  recommendations: jsonb("recommendations").$type<string[]>().notNull(),
  reasoning: text("reasoning").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Workout = typeof workouts.$inferSelect;
export type NewWorkout = typeof workouts.$inferInsert;
export type SavedWorkoutPlan = typeof savedWorkoutPlans.$inferSelect;
export type RecommendationHistoryEntry = typeof recommendationHistory.$inferSelect;
