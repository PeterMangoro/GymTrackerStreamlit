CREATE TABLE "recommendation_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"recommendation_type" text NOT NULL,
	"count" integer NOT NULL,
	"recommendations" jsonb NOT NULL,
	"reasoning" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_workout_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"workout_type" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"estimated_duration" integer NOT NULL,
	"total_volume" real NOT NULL,
	"exercises" jsonb NOT NULL,
	"tips" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workouts" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"exercise" text NOT NULL,
	"sets_reps_weight" text NOT NULL,
	"rpe" real NOT NULL,
	"muscle_group" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
