import { isRestOrRecovery, type WorkoutRecord } from "@/lib/data-processing";

import {
  createContextFeatures,
  getRecentExercises,
  getRecentExerciseSequence,
  latestWorkoutDate,
  mean,
  sortWorkouts,
  stdev,
} from "./features";
import {
  CollaborativeFilteringModel,
  ContentBasedModel,
  HybridRecommendationModel,
  WorkoutSequenceModel,
} from "./models";
import type {
  ContextFeatures,
  ModelPerformance,
  RecommendationMode,
  RecommendationResult,
} from "./types";

const MODE_LABELS: Record<RecommendationMode, string> = {
  hybrid: "Hybrid (Collaborative + Content + Context)",
  context_aware: "Context-Aware",
  collaborative: "Collaborative Filtering",
  content: "Content-Based Filtering",
  sequence: "Sequence-Based",
};

const OPPOSITE_GROUPS: Record<string, string[]> = {
  Chest: ["Back", "Legs"],
  Back: ["Chest", "Legs"],
  Legs: ["Chest", "Back", "Shoulders"],
  Shoulders: ["Legs", "Back"],
  Arms: ["Legs", "Chest"],
  Biceps: ["Triceps", "Legs"],
  Triceps: ["Biceps", "Legs"],
};

export class MLWorkoutRecommender {
  private hybrid = new HybridRecommendationModel();
  private collaborative = new CollaborativeFilteringModel();
  private content = new ContentBasedModel();
  private sequence = new WorkoutSequenceModel();
  trained = false;

  train(workouts: WorkoutRecord[]): boolean {
    if (workouts.length === 0) {
      this.trained = false;
      return false;
    }
    this.collaborative.fit(workouts);
    this.content.fit(workouts);
    this.sequence.fit(workouts);
    this.hybrid.collaborative = this.collaborative;
    this.hybrid.content = this.content;
    this.trained = true;
    return true;
  }

  getRecommendations(
    workouts: WorkoutRecord[],
    mode: RecommendationMode = "hybrid",
    count = 5,
  ): RecommendationResult {
    if (!this.trained) {
      this.train(workouts);
    }

    const context = createContextFeatures(workouts);
    const recent = getRecentExercises(workouts, 7);

    if (mode === "hybrid") {
      return {
        type: MODE_LABELS.hybrid,
        recommendations: this.hybrid.recommend(recent, context, count),
        reasoning: reasoning("hybrid", recent, context),
      };
    }
    if (mode === "collaborative") {
      return {
        type: MODE_LABELS.collaborative,
        recommendations: this.collaborative.recommend(recent, count),
        reasoning: reasoning("collaborative", recent),
      };
    }
    if (mode === "content") {
      return {
        type: MODE_LABELS.content,
        recommendations: this.content.recommend(recent, count),
        reasoning: reasoning("content", recent),
      };
    }
    if (mode === "sequence") {
      const sequence = getRecentExerciseSequence(workouts, 5);
      return {
        type: MODE_LABELS.sequence,
        recommendations: this.sequence.recommendNext(
          sequence.length > 0 ? sequence : recent,
          count,
        ),
        reasoning: reasoning("sequence", recent),
      };
    }
    return this.contextAware(workouts, context, count);
  }

  getModelPerformance(workouts: WorkoutRecord[]): ModelPerformance {
    if (!this.trained) {
      this.train(workouts);
    }
    return {
      totalWorkouts: workouts.length,
      uniqueExercises: new Set(workouts.map((row) => row.exercise)).size,
      muscleGroups: new Set(workouts.map((row) => row.muscleGroup)).size,
      predictionAccuracy: this.predictionAccuracy(workouts),
      modelStatus: "Trained and Ready",
    };
  }

  private contextAware(
    workouts: WorkoutRecord[],
    context: ContextFeatures,
    count: number,
  ): RecommendationResult {
    const rows = sortWorkouts(workouts);
    const reasoningParts: string[] = [];
    let recommendations: string[] = [];

    if (context.recoveryStatus === "needs_rest") {
      recommendations = ["Rest Day", "Light Stretching", "Walking"];
      reasoningParts.push("High RPE trend suggests need for recovery");
    } else if (context.recoveryStatus === "light_workout") {
      recommendations = ["Calf Raises", "Lateral Raises", "Facepulls", "Light Cardio"];
      reasoningParts.push("Moderate recovery needed - light exercises recommended");
    } else {
      const weakest = weakestMuscleGroup(rows);
      if (weakest) {
        recommendations = exercisesForMuscle(rows, weakest);
        reasoningParts.push(
          `${weakest} is undertrained - focusing on ${weakest} exercises`,
        );
      }
      const last = context.lastWorkoutMuscleGroup;
      if (last && last !== "Recovery") {
        const extras = (OPPOSITE_GROUPS[last] ?? []).flatMap((group) =>
          exercisesForMuscle(rows, group),
        );
        recommendations = [...recommendations, ...extras.slice(0, 3)];
        reasoningParts.push(
          `Last workout was ${last} - focusing on different muscle groups`,
        );
      }
    }

    return {
      type: MODE_LABELS.context_aware,
      recommendations: [...new Set(recommendations)].slice(0, count),
      reasoning: reasoningParts.join(" | "),
    };
  }

  private predictionAccuracy(workouts: WorkoutRecord[]): number {
    const rows = sortWorkouts(workouts);
    if (rows.length < 10) {
      return 0;
    }
    const testSize = Math.max(1, Math.floor(rows.length / 5));
    const testData = rows.slice(-testSize);
    let correct = 0;
    let total = 0;

    for (let i = 0; i < testData.length - 1; i += 1) {
      const historical = rows.slice(0, rows.length - testSize + i);
      const actual = testData[i + 1]?.exercise;
      if (!actual) {
        continue;
      }
      const recent = historical.slice(-3).map((row) => row.exercise);
      const context = createContextFeatures(historical, latestWorkoutDate(historical));
      const predictions = this.hybrid.recommend(recent, context, 5);
      if (predictions.includes(actual)) {
        correct += 1;
      }
      total += 1;
    }

    return total > 0 ? correct / total : 0;
  }
}

function weakestMuscleGroup(
  rows: ReturnType<typeof sortWorkouts>,
): string | null {
  const volume = new Map<string, number>();
  for (const row of rows) {
    if (isRestOrRecovery(row)) {
      continue;
    }
    volume.set(row.muscleGroup, (volume.get(row.muscleGroup) ?? 0) + row.totalVolume);
  }
  let weakest: string | null = null;
  let lowest = Number.POSITIVE_INFINITY;
  for (const [group, value] of volume) {
    if (value < lowest) {
      lowest = value;
      weakest = group;
    }
  }
  return weakest;
}

function exercisesForMuscle(
  rows: ReturnType<typeof sortWorkouts>,
  muscleGroup: string,
): string[] {
  return [
    ...new Set(
      rows
        .filter(
          (row) =>
            !isRestOrRecovery(row) &&
            (row.muscleGroup === muscleGroup ||
              row.muscleGroup.includes(muscleGroup) ||
              row.groupedMuscleGroup === muscleGroup),
        )
        .map((row) => row.exercise),
    ),
  ].slice(0, 5);
}

function reasoning(
  mode: Exclude<RecommendationMode, "context_aware">,
  recent: string[],
  context?: ContextFeatures,
): string {
  const parts: string[] = [];
  if (mode === "hybrid") {
    parts.push(
      "Combines your exercise preferences with similar exercise characteristics",
    );
    if (context && context.recoveryStatus !== "ready") {
      parts.push(`Adjusted for recovery status: ${context.recoveryStatus}`);
    }
  } else if (mode === "collaborative") {
    parts.push("Based on exercises you've done frequently");
  } else if (mode === "content") {
    parts.push("Based on similarity to exercises you prefer");
  } else {
    parts.push("Based on your workout patterns and sequences");
  }
  if (recent.length > 0) {
    parts.push(`Considering your recent exercises: ${recent.slice(0, 3).join(", ")}`);
  }
  return parts.join(" | ");
}

export function recommendWorkouts(
  workouts: WorkoutRecord[],
  mode: RecommendationMode = "hybrid",
  count = 5,
): { result: RecommendationResult; performance: ModelPerformance } {
  const recommender = new MLWorkoutRecommender();
  recommender.train(workouts);
  return {
    result: recommender.getRecommendations(workouts, mode, count),
    performance: recommender.getModelPerformance(workouts),
  };
}

export function muscleBalanceScore(workouts: WorkoutRecord[]): number {
  const rows = sortWorkouts(workouts);
  const volume = new Map<string, number>();
  for (const row of rows) {
    volume.set(row.muscleGroup, (volume.get(row.muscleGroup) ?? 0) + row.totalVolume);
  }
  const values = [...volume.values()];
  const avg = mean(values);
  if (avg === 0) {
    return 0;
  }
  return 1 - stdev(values) / avg;
}
