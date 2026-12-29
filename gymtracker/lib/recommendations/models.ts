import { isRestOrRecovery, type WorkoutRecord } from "@/lib/data-processing";

import {
  cosineSimilarity,
  createExerciseEmbeddings,
  sortWorkouts,
} from "./features";
import type { ContextFeatures } from "./types";

function trainingRows(workouts: WorkoutRecord[]) {
  return sortWorkouts(workouts).filter((row) => !isRestOrRecovery(row));
}

export class CollaborativeFilteringModel {
  topExercises: string[] = [];
  private similarity = new Map<string, Map<string, number>>();

  fit(workouts: WorkoutRecord[]) {
    const rows = trainingRows(workouts);
    const counts = new Map<string, number>();
    for (const row of rows) {
      counts.set(row.exercise, (counts.get(row.exercise) ?? 0) + 1);
    }
    this.topExercises = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 20)
      .map(([exercise]) => exercise);

    const datesByExercise = new Map<string, Set<string>>();
    for (const exercise of this.topExercises) {
      datesByExercise.set(exercise, new Set());
    }
    for (const row of rows) {
      datesByExercise.get(row.exercise)?.add(row.date);
    }

    this.similarity = new Map();
    for (const left of this.topExercises) {
      const row = new Map<string, number>();
      const leftDates = datesByExercise.get(left) ?? new Set();
      for (const right of this.topExercises) {
        if (left === right) {
          row.set(right, 1);
          continue;
        }
        const rightDates = datesByExercise.get(right) ?? new Set();
        let intersection = 0;
        for (const date of leftDates) {
          if (rightDates.has(date)) {
            intersection += 1;
          }
        }
        const union = new Set([...leftDates, ...rightDates]).size;
        row.set(right, intersection / Math.max(union, 1));
      }
      this.similarity.set(left, row);
    }
  }

  recommend(recentExercises: string[], nRecommendations = 5): string[] {
    if (recentExercises.length === 0) {
      return this.topExercises.slice(0, nRecommendations);
    }

    const scores = new Map<string, number>();
    for (const exercise of this.topExercises) {
      if (recentExercises.includes(exercise)) {
        continue;
      }
      let score = 0;
      for (const recent of recentExercises) {
        score += this.similarity.get(exercise)?.get(recent) ?? 0;
      }
      scores.set(exercise, score / recentExercises.length);
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, nRecommendations)
      .map(([exercise]) => exercise);
  }
}

export class ContentBasedModel {
  private embeddings: Record<string, number[]> = {};

  fit(workouts: WorkoutRecord[]) {
    this.embeddings = createExerciseEmbeddings(trainingRows(workouts));
  }

  recommend(preferredExercises: string[], nRecommendations = 5): string[] {
    const exercises = Object.keys(this.embeddings);
    if (preferredExercises.length === 0) {
      return exercises.slice(0, nRecommendations);
    }

    const preferredVectors = preferredExercises
      .map((exercise) => this.embeddings[exercise])
      .filter((vector): vector is number[] => Boolean(vector));
    if (preferredVectors.length === 0) {
      return exercises.slice(0, nRecommendations);
    }

    const preference = preferredVectors[0].map((_, index) => {
      return (
        preferredVectors.reduce((sum, vector) => sum + vector[index], 0) /
        preferredVectors.length
      );
    });

    const similarities = exercises
      .filter((exercise) => !preferredExercises.includes(exercise))
      .map((exercise) => ({
        exercise,
        score: cosineSimilarity(preference, this.embeddings[exercise]),
      }))
      .sort((a, b) => b.score - a.score || a.exercise.localeCompare(b.exercise));

    return similarities.slice(0, nRecommendations).map((item) => item.exercise);
  }
}

export class HybridRecommendationModel {
  collaborative = new CollaborativeFilteringModel();
  content = new ContentBasedModel();

  fit(workouts: WorkoutRecord[]) {
    this.collaborative.fit(workouts);
    this.content.fit(workouts);
  }

  recommend(
    recentExercises: string[],
    context: ContextFeatures,
    nRecommendations = 5,
  ): string[] {
    const collab = this.collaborative.recommend(
      recentExercises,
      nRecommendations * 2,
    );
    const content = this.content.recommend(recentExercises, nRecommendations * 2);
    const scores = new Map<string, number>();

    collab.forEach((exercise, index) => {
      const score = 0.6 * (1 - index / Math.max(collab.length, 1));
      scores.set(exercise, (scores.get(exercise) ?? 0) + score);
    });
    content.forEach((exercise, index) => {
      const score = 0.4 * (1 - index / Math.max(content.length, 1));
      scores.set(exercise, (scores.get(exercise) ?? 0) + score);
    });

    const adjustments = contextAdjustments(context);
    for (const exercise of scores.keys()) {
      scores.set(exercise, (scores.get(exercise) ?? 0) * (adjustments[exercise] ?? 1));
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, nRecommendations)
      .map(([exercise]) => exercise);
  }
}

function contextAdjustments(context: ContextFeatures): Record<string, number> {
  const adjustments: Record<string, number> = {};
  if (context.recoveryStatus === "needs_rest") {
    for (const exercise of ["Calf Raises", "Lateral Raises", "Facepulls"]) {
      adjustments[exercise] = 1.5;
    }
  } else if (context.recoveryStatus === "light_workout") {
    for (const exercise of ["Arnold Press", "Cable Rows", "Leg Press"]) {
      adjustments[exercise] = 1.3;
    }
  }
  return adjustments;
}

export type SequenceTransition = {
  from: string;
  to: string;
};

export function buildSequenceTransitions(
  workouts: WorkoutRecord[],
): SequenceTransition[] {
  const rows = trainingRows(workouts);
  const byDate = new Map<string, string[]>();
  for (const row of rows) {
    const list = byDate.get(row.date) ?? [];
    list.push(row.exercise);
    byDate.set(row.date, list);
  }

  const dates = [...byDate.keys()].sort();
  const transitions: SequenceTransition[] = [];

  for (let dayIndex = 0; dayIndex < dates.length; dayIndex += 1) {
    const exercises = byDate.get(dates[dayIndex]) ?? [];
    for (let i = 0; i < exercises.length - 1; i += 1) {
      transitions.push({ from: exercises[i], to: exercises[i + 1] });
    }
    const nextDate = dates[dayIndex + 1];
    if (nextDate && exercises.length > 0) {
      const nextExercises = byDate.get(nextDate) ?? [];
      if (nextExercises.length > 0) {
        transitions.push({
          from: exercises[exercises.length - 1],
          to: nextExercises[0],
        });
      }
    }
  }

  return transitions;
}

export class WorkoutSequenceModel {
  exercises: string[] = [];
  private transitions = new Map<string, Map<string, number>>();

  fit(workouts: WorkoutRecord[]) {
    const pairs = buildSequenceTransitions(workouts);
    const names = new Set<string>();
    for (const pair of pairs) {
      names.add(pair.from);
      names.add(pair.to);
    }
    this.exercises = [...names].sort();
    this.transitions = new Map();
    const counts = new Map<string, Map<string, number>>();

    for (const pair of pairs) {
      const row = counts.get(pair.from) ?? new Map<string, number>();
      row.set(pair.to, (row.get(pair.to) ?? 0) + 1);
      counts.set(pair.from, row);
    }

    for (const [from, row] of counts) {
      const total = [...row.values()].reduce((sum, value) => sum + value, 0);
      const probs = new Map<string, number>();
      for (const [to, count] of row) {
        probs.set(to, count / Math.max(total, 1));
      }
      this.transitions.set(from, probs);
    }
  }

  recommendNext(currentSequence: string[], nRecommendations = 5): string[] {
    if (currentSequence.length === 0) {
      return this.exercises.slice(0, nRecommendations);
    }

    const scores = new Map<string, number>();
    for (const exercise of this.exercises) {
      if (currentSequence.includes(exercise)) {
        continue;
      }
      let score = 0;
      for (const previous of currentSequence) {
        score += this.transitions.get(previous)?.get(exercise) ?? 0;
      }
      scores.set(exercise, score / currentSequence.length);
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, nRecommendations)
      .map(([exercise]) => exercise);
  }

  transitionProbability(from: string, to: string): number {
    return this.transitions.get(from)?.get(to) ?? 0;
  }
}
