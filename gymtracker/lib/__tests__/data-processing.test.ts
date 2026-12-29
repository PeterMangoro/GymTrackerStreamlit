import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { buildAnalytics } from "../analytics";
import {
  calculateTotalVolume,
  enrichWorkout,
  expandMuscleGroups,
  parseSetsRepsWeight,
  type WorkoutRecord,
} from "../data-processing";
import { isoWeekKey } from "../dates";
import { parseQuickNote } from "../quick-note";

const PREVIOUSLY_DROPPED = [
  "3xfailure",
  "10x45lb/side;2x8x70lb/side",
  "10x45lb/side;8x55lb/side;8x65lb/side;8x65lb/side",
  "3x25lb/side",
  "10x45lb/side;10x55lb/side;10x65lb/side;2x75lb/side",
  "5x50lb",
  "12x88lb;12x99lb;12x110lb;12x121lb",
  "10x50lb/side;10x60lb/side;10x70lb/side;2x80lb/side",
  "10x45lb/side;10x70lb/side;10x70lb/side;10x70lb/side",
  "3x10/legx25lb",
  "3x70lb",
  "10x30lb;10x35lb;10x35lb;10x35lb",
  "12x55lb;12x66lb;12x66lb",
];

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

describe("parseSetsRepsWeight", () => {
  it("parses standard 3-part sets", () => {
    assert.deepEqual(parseSetsRepsWeight("3x10x135lb; 2x8x155lb"), [
      { sets: 3, reps: 10, weight: 135 },
      { sets: 2, reps: 8, weight: 155 },
    ]);
  });

  it("parses failure sets before splitting on x", () => {
    assert.deepEqual(parseSetsRepsWeight("3xfailure"), [
      { sets: 3, reps: 0, weight: 0 },
    ]);
    assert.equal(calculateTotalVolume(parseSetsRepsWeight("3xfailure")), 0);
  });

  it("parses 2-part reps x weight groups as one set", () => {
    assert.deepEqual(parseSetsRepsWeight("10x45lb/side"), [
      { sets: 1, reps: 10, weight: 45 },
    ]);
    assert.deepEqual(parseSetsRepsWeight("5x50lb"), [
      { sets: 1, reps: 5, weight: 50 },
    ]);
    assert.deepEqual(parseSetsRepsWeight("3x70lb"), [
      { sets: 1, reps: 3, weight: 70 },
    ]);
  });

  it("strips /leg from reps and keeps written /side load", () => {
    assert.deepEqual(parseSetsRepsWeight("3x10/legx25lb"), [
      { sets: 3, reps: 10, weight: 25 },
    ]);
    assert.deepEqual(parseSetsRepsWeight("4x8x90lb/side"), [
      { sets: 4, reps: 8, weight: 90 },
    ]);
  });

  it("treats bodyweight and Rest Day as zero-load", () => {
    assert.deepEqual(parseSetsRepsWeight("3x12xBW"), [
      { sets: 3, reps: 12, weight: 0 },
    ]);
    assert.deepEqual(parseSetsRepsWeight("0"), []);
    assert.equal(calculateTotalVolume(parseSetsRepsWeight("3x12xBW")), 0);
  });

  it("parses every set group in workouts.csv, including previously dropped rows", () => {
    const workouts = loadCsvWorkouts();
    assert.equal(workouts.length, 86);

    for (const workout of workouts) {
      if (workout.setsRepsWeight === "0") {
        assert.deepEqual(parseSetsRepsWeight(workout.setsRepsWeight), []);
        continue;
      }

      for (const group of workout.setsRepsWeight.split(";")) {
        const parsed = parseSetsRepsWeight(group);
        assert.equal(
          parsed.length,
          1,
          `Failed to parse ${workout.exercise} group ${group}`,
        );
      }
    }

    for (const sets of PREVIOUSLY_DROPPED) {
      assert.ok(
        parseSetsRepsWeight(sets).length > 0,
        `Expected previously dropped string to parse: ${sets}`,
      );
    }
  });
});

describe("muscle expansion", () => {
  it("expands slash and parenthetical compound groups", () => {
    assert.deepEqual(expandMuscleGroups("Back/Biceps"), ["Back", "Biceps"]);
    assert.deepEqual(
      expandMuscleGroups("Posterior Chain (Glutes/Hamstrings/Back)"),
      ["Glutes", "Hamstrings", "Back"],
    );
  });
});

describe("quick note parser", () => {
  const history: WorkoutRecord[] = [
    {
      id: 1,
      date: "2025-10-16",
      exercise: "Bench Press",
      setsRepsWeight: "3x10x135lb",
      rpe: 8,
      muscleGroup: "Chest",
    },
    {
      id: 2,
      date: "2025-10-16",
      exercise: "Pull Ups",
      setsRepsWeight: "3xfailure",
      rpe: 9,
      muscleGroup: "Back",
    },
  ];

  it("parses GymNote+ prose and existing sets strings", () => {
    const result = parseQuickNote(
      [
        "Incline Barbell Bench 140lbs - 10, 10, 8",
        "Bench Press 3x10x135lb",
        "Pull Ups 3xfailure",
        "",
        "Unknown Lift 3x8x50lb @9",
      ].join("\n"),
      { date: "2025-10-16", history },
    );

    assert.equal(result.lines.length, 4);
    assert.equal(
      result.lines[0].setsRepsWeight,
      "1x10x140lb; 1x10x140lb; 1x8x140lb",
    );
    assert.equal(result.lines[0].unresolved, true);
    assert.equal(result.lines[1].exercise, "Bench Press");
    assert.equal(result.lines[1].muscleGroup, "Chest");
    assert.equal(result.lines[1].rpe, 8);
    assert.equal(result.lines[2].setsRepsWeight, "3xfailure");
    assert.equal(result.lines[2].muscleGroup, "Back");
    assert.equal(result.lines[3].rpe, 9);
    assert.equal(result.unresolvedCount, 2);
  });

  it("parses GymNote+ prose lines containing failure reps", () => {
    const result = parseQuickNote(
      "DB Shoulder Press 100 lbs - 11, 8, failure",
      {
        date: "2025-10-16",
        history,
        muscleOverrides: {
          "0:DB Shoulder Press 100 lbs - 11, 8, failure": "Shoulders",
        },
      },
    );

    assert.equal(result.lines.length, 1);
    assert.equal(result.lines[0].exercise, "DB Shoulder Press");
    assert.equal(
      result.lines[0].setsRepsWeight,
      "1x11x100lb; 1x8x100lb; 1xfailure",
    );
    assert.equal(result.lines[0].muscleGroup, "Shoulders");
    assert.equal(result.lines[0].unresolved, false);
    assert.equal(result.lines[0].error, null);
  });
});

describe("analytics", () => {
  it("builds a snapshot from workouts.csv anchored to the latest date", () => {
    const workouts = loadCsvWorkouts();
    const snapshot = buildAnalytics(workouts);

    assert.equal(snapshot.latestDate, "2025-10-16");
    assert.equal(snapshot.earliestDate, "2025-09-15");
    assert.equal(snapshot.recentWorkouts.length, 10);
    assert.equal(snapshot.weeklyGoal.targetDays, 4);
    assert.equal(isoWeekKey(snapshot.latestDate ?? ""), "2025-W42");
    assert.equal(snapshot.weeklyGoal.weekStart, "2025-10-13");
    assert.ok(snapshot.weeklyGoal.completedDays >= 1);
    assert.equal(
      snapshot.weeklyGoal.met,
      snapshot.weeklyGoal.completedDays >= 4,
    );
    assert.ok(snapshot.radar.grouped.length > 0);
    assert.ok(snapshot.radar.detailed.length > 0);
    assert.equal(snapshot.recovery.length, 5);
    assert.ok(snapshot.heatmap.length > 0);
    assert.ok(snapshot.topExercises.length > 0);
    assert.ok(snapshot.personalRecords.length > 0);
    assert.ok(snapshot.weeklyVolume.length > 0);
    assert.ok(snapshot.weeklyRpe.length > 0);
    assert.ok(snapshot.intensityZones.length > 0);

    const pullUps = enrichWorkout(
      workouts.find((workout) => workout.setsRepsWeight === "3xfailure")!,
    );
    assert.equal(pullUps.parsedSets[0]?.sets, 3);
    assert.equal(pullUps.totalVolume, 0);

    const twoPart = enrichWorkout(
      workouts.find((workout) => workout.setsRepsWeight === "5x50lb")!,
    );
    assert.equal(twoPart.totalVolume, 250);
  });

  it("marks high-RPE muscles as ready once more than 3 days have elapsed", () => {
    const snapshot = buildAnalytics([
      {
        id: 1,
        date: "2025-10-01",
        exercise: "Back Squat",
        setsRepsWeight: "3x8x185lb",
        rpe: 9.5,
        muscleGroup: "Legs",
      },
      {
        id: 2,
        date: "2025-10-10",
        exercise: "Bench Press",
        setsRepsWeight: "3x8x135lb",
        rpe: 8,
        muscleGroup: "Chest",
      },
    ]);

    const legs = snapshot.recovery.find((item) => item.muscleGroup === "Legs");
    const chest = snapshot.recovery.find((item) => item.muscleGroup === "Chest");
    assert.equal(legs?.status, "ready");
    assert.equal(chest?.status, "trained_today");
  });
});
