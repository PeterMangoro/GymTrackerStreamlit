import { readFileSync } from "node:fs";
import path from "node:path";

import { count } from "drizzle-orm";

import { db } from "./index";
import { workouts } from "./schema";

type CsvWorkout = {
  date: string;
  exercise: string;
  setsRepsWeight: string;
  rpe: number;
  muscleGroup: string;
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseCsv(contents: string): CsvWorkout[] {
  const lines = contents
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const [header, ...rows] = lines;
  if (header !== "Date,Exercise,Sets x Reps x Weight,RPE,Muscle Group") {
    throw new Error(`Unexpected workouts.csv header: ${header}`);
  }

  return rows.map((line, index) => {
    const columns = splitCsvLine(line);
    if (columns.length !== 5) {
      throw new Error(`Malformed CSV row ${index + 2}: ${line}`);
    }

    const [date, exercise, setsRepsWeight, rpe, muscleGroup] = columns;
    const parsedRpe = Number(rpe);
    if (!date || !exercise || !setsRepsWeight || Number.isNaN(parsedRpe) || !muscleGroup) {
      throw new Error(`Invalid CSV row ${index + 2}: ${line}`);
    }

    return {
      date,
      exercise,
      setsRepsWeight,
      rpe: parsedRpe,
      muscleGroup,
    };
  });
}

async function seed() {
  const reset = process.argv.includes("--reset");
  const csvPath = path.resolve(process.cwd(), "../workouts.csv");
  const rows = parseCsv(readFileSync(csvPath, "utf8"));

  if (rows.length === 0) {
    throw new Error(`No workout rows found in ${csvPath}`);
  }

  const [{ value: existingCount }] = await db
    .select({ value: count() })
    .from(workouts);

  if (existingCount > 0 && !reset) {
    console.log(
      `workouts already has ${existingCount} rows; skipping seed. Pass --reset to replace them.`,
    );
    return;
  }

  if (reset) {
    await db.delete(workouts);
  }

  await db.insert(workouts).values(rows);

  const [{ value: insertedCount }] = await db
    .select({ value: count() })
    .from(workouts);

  console.log(`Seeded ${insertedCount} workouts from ${csvPath}`);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
