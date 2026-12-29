import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { enrichWorkout, type WorkoutRecord } from "../data-processing";
import {
  buildExerciseDatabase,
  buildSequenceTransitions,
  getRecentExercises,
  recommendCompleteWorkout,
  recommendWorkouts,
  sessionAverageReps,
  targetRepsForExercise,
} from "../recommendations";
import { CollaborativeFilteringModel } from "../recommendations/models";

function loadCsvWorkouts(): WorkoutRecord[] {
  const csvPath = path.resolve(process.cwd(), "../workouts.csv");
  const lines = readFileSync(csvPath, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const [, ...rows] = lines;

  return rows.map((line, index) => {
    const [date, exercise, setsRepsWeight, rpe, muscleGroup] = line.split(",");
    return {
      id: index + 1,
      date,
      exercise,
      setsRepsWeight,
      rpe: Number(rpe),
      muscleGroup,
    };
  });
}

describe("complete workout stats", () => {
  it("uses the mean of per-session average reps", () => {
    const workouts = loadCsvWorkouts();
    const database = buildExerciseDatabase(workouts);
    const arnold = workouts
      .filter((row) => row.exercise === "Arnold Press")
      .map(enrichWorkout);
    const expected =
      arnold.reduce((sum, row) => sum + sessionAverageReps(row), 0) / arnold.length;
    const buggy =
      arnold.reduce((sum, row) => sum + row.totalReps, 0) /
      arnold.length /
      arnold.length;

    assert.ok(database["Arnold Press"]);
    assert.equal(database["Arnold Press"].avgReps, expected);
    assert.notEqual(database["Arnold Press"].avgReps, buggy);
  });

  it("applies squat and curl rep ranges from the exercise name", () => {
    assert.equal(targetRepsForExercise("Back Squat", 10, "ready"), 8);
    assert.equal(targetRepsForExercise("Barbell Curl", 6, "ready"), 8);
    assert.equal(targetRepsForExercise("Overhead Cable Tricep Extension", 12, "ready"), 12);
    assert.equal(targetRepsForExercise("Bench Press", 10, "ready"), 10);
  });

  it("builds a complete plan from the seeded workouts", () => {
    const plan = recommendCompleteWorkout(loadCsvWorkouts(), "balanced", 60);
    assert.ok(plan.exercises.length >= 3);
    assert.ok(plan.exercises.every((exercise) => exercise.exercise !== "Rest Day"));
    assert.ok(plan.totalVolume > 0);
  });

  it("reflects multi-day rest gaps in complete workout tips and RPE targets", () => {
    const plan = recommendCompleteWorkout(
      [
        {
          id: 1,
          date: "2025-10-01",
          exercise: "Bench Press",
          setsRepsWeight: "3x10x135lb",
          rpe: 8,
          muscleGroup: "Chest",
        },
        {
          id: 2,
          date: "2025-10-08",
          exercise: "Back Squat",
          setsRepsWeight: "3x8x185lb",
          rpe: 8,
          muscleGroup: "Legs",
        },
      ],
      "balanced",
      60,
    );

    assert.ok(
      plan.tips.some((tip) => tip.includes("well-rested")),
      "Expected well-rested tip when gap > 3 days",
    );
    assert.equal(plan.exercises[0]?.rpeTarget, 8);
  });
});

describe("recommenders", () => {
  it("anchors the 7-day recent window to the latest workout date", () => {
    const recent = getRecentExercises(loadCsvWorkouts(), 7);
    assert.ok(recent.includes("Incline Barbell Bench"));
    assert.ok(recent.includes("Hack Squat"));
    assert.equal(recent.includes("Arnold Press"), false);
  });

  it("keys collaborative similarity by exercise name", () => {
    const model = new CollaborativeFilteringModel();
    model.fit(loadCsvWorkouts());
    const recs = model.recommend(["Arnold Press"], 5);
    assert.equal(recs.length, 5);
    assert.ok(recs.every((exercise) => model.topExercises.includes(exercise)));
    assert.equal(recs.includes("Arnold Press"), false);
  });

  it("records consecutive and cross-day exercise transitions", () => {
    const transitions = buildSequenceTransitions(loadCsvWorkouts());
    assert.ok(
      transitions.some(
        (pair) =>
          pair.from === "Incline Barbell Bench Press" &&
          pair.to === "Flat Barbell Bench Press",
      ),
    );
    assert.ok(
      transitions.some(
        (pair) =>
          pair.from === "Overhead Cable Tricep Extension" &&
          pair.to === "Pull Ups",
      ),
    );
    assert.equal(
      transitions.every((pair) => pair.from === pair.to),
      false,
    );
  });

  it("returns ranked recommendations for every mode", () => {
    const workouts = loadCsvWorkouts();
    for (const mode of [
      "hybrid",
      "context_aware",
      "collaborative",
      "content",
      "sequence",
    ] as const) {
      const { result, performance } = recommendWorkouts(workouts, mode, 5);
      assert.ok(result.recommendations.length > 0);
      assert.ok(result.reasoning.length > 0);
      assert.equal(performance.totalWorkouts, 86);
      assert.ok(performance.predictionAccuracy >= 0);
    }
  });
});
