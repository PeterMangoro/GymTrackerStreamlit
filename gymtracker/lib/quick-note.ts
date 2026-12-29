import { DEFAULT_QUICK_NOTE_RPE } from "./constants";
import {
  calculateTotalVolume,
  parseSetsRepsWeight,
  type WorkoutRecord,
} from "./data-processing";

export type QuickNoteHistoryItem = Pick<
  WorkoutRecord,
  "date" | "exercise" | "muscleGroup" | "id"
>;

export type QuickNoteLine = {
  raw: string;
  exercise: string;
  setsRepsWeight: string;
  rpe: number;
  muscleGroup: string | null;
  inferredMuscleGroup: boolean;
  volume: number;
  unresolved: boolean;
  error: string | null;
};

export type QuickNoteParseResult = {
  date: string;
  lines: QuickNoteLine[];
  unresolvedCount: number;
};

const SETS_STRING_PATTERN =
  /^(.*\S)\s+((?:\d+\s*x\s*failure)|(?:\d+(?:\.\d+)?\s*x\s*.+))$/i;
const PROSE_PATTERN =
  /^(.*\S)\s+(\d+(?:\.\d+)?)\s*(?:lbs?|pounds?)?\s*[-–]\s*((?:\d+|failure)(?:\s*,\s*(?:\d+|failure))*)$/i;

function extractLineRpe(line: string, fallbackRpe: number): { text: string; rpe: number } {
  const rpeMatch = line.match(/\s+(?:RPE\s+(\d+(?:\.\d+)?)|@(\d+(?:\.\d+)?))\s*$/i);
  if (!rpeMatch) {
    return { text: line.trim(), rpe: fallbackRpe };
  }

  const rpe = Number(rpeMatch[1] ?? rpeMatch[2]);
  return {
    text: line.slice(0, rpeMatch.index).trim(),
    rpe,
  };
}

function proseToSetsString(weight: number, repsList: string): string | null {
  const tokens = repsList
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return null;
  }

  const weightLabel = String(weight);
  const parts: string[] = [];

  for (const token of tokens) {
    if (/^failure$/i.test(token)) {
      parts.push("1xfailure");
      continue;
    }
    const rep = Number(token);
    if (!Number.isInteger(rep) || rep <= 0) {
      return null;
    }
    parts.push(`1x${rep}x${weightLabel}lb`);
  }

  return parts.join("; ");
}

function inferMuscleGroup(
  exercise: string,
  history: QuickNoteHistoryItem[],
): string | null {
  const needle = exercise.trim().toLowerCase();
  const matches = history
    .filter((item) => item.exercise.trim().toLowerCase() === needle)
    .sort((a, b) => {
      if (a.date === b.date) {
        return (b.id ?? 0) - (a.id ?? 0);
      }
      return a.date < b.date ? 1 : -1;
    });

  return matches[0]?.muscleGroup ?? null;
}

function parseQuickNoteLine(
  raw: string,
  index: number,
  fallbackRpe: number,
  history: QuickNoteHistoryItem[],
  muscleOverrides: Record<string, string> = {},
): QuickNoteLine {
  const { text, rpe } = extractLineRpe(raw, fallbackRpe);

  if (rpe < 0 || rpe > 10 || Number.isNaN(rpe)) {
    return {
      raw,
      exercise: "",
      setsRepsWeight: "",
      rpe,
      muscleGroup: null,
      inferredMuscleGroup: false,
      volume: 0,
      unresolved: true,
      error: "RPE must be between 0 and 10",
    };
  }

  let exercise = "";
  let setsRepsWeight = "";

  const proseMatch = text.match(PROSE_PATTERN);
  const setsMatch = text.match(SETS_STRING_PATTERN);

  if (proseMatch) {
    exercise = proseMatch[1].trim();
    const stored = proseToSetsString(Number(proseMatch[2]), proseMatch[3]);
    if (!stored) {
      return {
        raw,
        exercise,
        setsRepsWeight: "",
        rpe,
        muscleGroup: null,
        inferredMuscleGroup: false,
        volume: 0,
        unresolved: true,
        error: "Could not parse reps from Quick Note line",
      };
    }
    setsRepsWeight = stored;
  } else if (setsMatch) {
    exercise = setsMatch[1].trim();
    setsRepsWeight = setsMatch[2].replace(/\s+/g, "");
  } else {
    return {
      raw,
      exercise: text,
      setsRepsWeight: "",
      rpe,
      muscleGroup: null,
      inferredMuscleGroup: false,
      volume: 0,
      unresolved: true,
      error: "Could not parse exercise and sets",
    };
  }

  const override =
    muscleOverrides[`${index}:${raw}`] ??
    muscleOverrides[raw] ??
    muscleOverrides[exercise];
  const inferred = inferMuscleGroup(exercise, history);
  const muscleGroup = override ?? inferred;
  const parsedSets = parseSetsRepsWeight(setsRepsWeight);

  return {
    raw,
    exercise,
    setsRepsWeight,
    rpe,
    muscleGroup,
    inferredMuscleGroup: Boolean(!override && inferred),
    volume: calculateTotalVolume(parsedSets),
    unresolved: !muscleGroup,
    error: parsedSets.length === 0 && setsRepsWeight !== "0" ? "Parsed sets are empty" : null,
  };
}

export function parseQuickNote(
  text: string,
  options: {
    date: string;
    defaultRpe?: number;
    history?: QuickNoteHistoryItem[];
    muscleOverrides?: Record<string, string>;
  },
): QuickNoteParseResult {
  const fallbackRpe = options.defaultRpe ?? DEFAULT_QUICK_NOTE_RPE;
  const history = options.history ?? [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) =>
      parseQuickNoteLine(line, index, fallbackRpe, history, options.muscleOverrides),
    );

  return {
    date: options.date,
    lines,
    unresolvedCount: lines.filter((line) => line.unresolved || line.error).length,
  };
}
