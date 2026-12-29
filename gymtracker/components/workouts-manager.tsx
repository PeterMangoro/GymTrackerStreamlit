"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { PageHeader, Surface, fieldClassName } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TablePagination,
  slicePage,
  useTablePagination,
} from "@/components/table-pagination";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  addWorkout,
  addWorkoutsBatch,
  deleteWorkout,
  updateWorkout,
} from "@/app/actions";
import {
  DEFAULT_QUICK_NOTE_RPE,
  DETAILED_MUSCLE_GROUPS,
} from "@/lib/constants";
import {
  enrichWorkout,
  type WorkoutRecord,
} from "@/lib/data-processing";
import { formatNumber, formatVolume } from "@/lib/format";
import { parseQuickNote } from "@/lib/quick-note";

const MUSCLE_OPTIONS = ["All", ...DETAILED_MUSCLE_GROUPS];
const SORT_OPTIONS = [
  "Date (Newest)",
  "Date (Oldest)",
  "Exercise",
  "RPE",
  "Total Volume",
] as const;

type SortOption = (typeof SORT_OPTIONS)[number];

type WorkoutsManagerProps = {
  workouts: WorkoutRecord[];
  latestDate: string;
};

function emptyDraft(latestDate: string) {
  return {
    date: latestDate,
    exercise: "",
    setsRepsWeight: "",
    rpe: 8,
    muscleGroup: "Chest",
  };
}

type WorkoutDraft = ReturnType<typeof emptyDraft>;

function WorkoutDraftFields({
  draft,
  idPrefix,
  onChange,
}: {
  draft: WorkoutDraft;
  idPrefix: string;
  onChange: (next: WorkoutDraft) => void;
}) {
  return (
    <div className="grid gap-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-date`}>Date</Label>
        <Input
          id={`${idPrefix}-date`}
          type="date"
          value={draft.date}
          onChange={(event) => onChange({ ...draft, date: event.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-exercise`}>Exercise</Label>
        <Input
          id={`${idPrefix}-exercise`}
          value={draft.exercise}
          onChange={(event) =>
            onChange({ ...draft, exercise: event.target.value })
          }
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-sets`}>Sets x Reps x Weight</Label>
        <Input
          id={`${idPrefix}-sets`}
          value={draft.setsRepsWeight}
          onChange={(event) =>
            onChange({ ...draft, setsRepsWeight: event.target.value })
          }
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-muscle`}>Muscle group</Label>
        <select
          id={`${idPrefix}-muscle`}
          className={fieldClassName}
          value={draft.muscleGroup}
          onChange={(event) =>
            onChange({ ...draft, muscleGroup: event.target.value })
          }
        >
          {MUSCLE_OPTIONS.map((muscle) => (
            <option key={muscle} value={muscle}>
              {muscle}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-rpe`}>RPE</Label>
        <Input
          id={`${idPrefix}-rpe`}
          type="number"
          min={0}
          max={10}
          step={0.5}
          value={draft.rpe}
          onChange={(event) =>
            onChange({ ...draft, rpe: Number(event.target.value) })
          }
        />
      </div>
    </div>
  );
}

export function WorkoutsManager({ workouts, latestDate }: WorkoutsManagerProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [quickNote, setQuickNote] = useState("");
  const [quickDate, setQuickDate] = useState(latestDate);
  const [quickRpe, setQuickRpe] = useState(DEFAULT_QUICK_NOTE_RPE);
  const [muscleOverrides, setMuscleOverrides] = useState<Record<string, string>>(
    {},
  );

  const [form, setForm] = useState(emptyDraft(latestDate));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState(emptyDraft(latestDate));

  const [muscleFilter, setMuscleFilter] = useState("All");
  const [exerciseFilter, setExerciseFilter] = useState("All");
  const [sortBy, setSortBy] = useState<SortOption>("Date (Newest)");

  const preview = useMemo(
    () =>
      parseQuickNote(quickNote, {
        date: quickDate,
        defaultRpe: quickRpe,
        history: workouts,
        muscleOverrides,
      }),
    [muscleOverrides, quickDate, quickNote, quickRpe, workouts],
  );

  const enriched = useMemo(
    () => workouts.map((workout) => enrichWorkout(workout)),
    [workouts],
  );

  const exercises = useMemo(
    () => [...new Set(workouts.map((workout) => workout.exercise))].sort(),
    [workouts],
  );
  const selectedExerciseFilter =
    exerciseFilter === "All" || exercises.includes(exerciseFilter)
      ? exerciseFilter
      : "All";

  const history = useMemo(() => {
    const filtered = enriched.filter((workout) => {
      const muscleOk = muscleFilter === "All" || workout.muscleGroup === muscleFilter;
      const exerciseOk =
        selectedExerciseFilter === "All" ||
        workout.exercise === selectedExerciseFilter;
      return muscleOk && exerciseOk;
    });

    return filtered.sort((a, b) => {
      if (sortBy === "Date (Oldest)") {
        return a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0);
      }
      if (sortBy === "Exercise") {
        return a.exercise.localeCompare(b.exercise);
      }
      if (sortBy === "RPE") {
        return b.rpe - a.rpe;
      }
      if (sortBy === "Total Volume") {
        return b.totalVolume - a.totalVolume;
      }
      return b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0);
    });
  }, [enriched, selectedExerciseFilter, muscleFilter, sortBy]);
  const pagination = useTablePagination(
    history.length,
    15,
    `${muscleFilter}|${selectedExerciseFilter}|${sortBy}`,
  );
  const pagedHistory = slicePage(history, pagination.page, pagination.pageSize);

  function refresh() {
    router.refresh();
  }

  function showResult(success: boolean, text: string) {
    if (success) {
      setError(null);
      setMessage(text);
      refresh();
    } else {
      setMessage(null);
      setError(text);
    }
  }

  function saveQuickNote() {
    if (preview.lines.length === 0) {
      showResult(false, "Add at least one Quick Note line.");
      return;
    }
    if (preview.unresolvedCount > 0) {
      showResult(false, "Resolve every Quick Note line before saving.");
      return;
    }

    startTransition(async () => {
      const result = await addWorkoutsBatch(
        preview.lines.map((line) => ({
          date: quickDate,
          exercise: line.exercise,
          setsRepsWeight: line.setsRepsWeight,
          rpe: line.rpe,
          muscleGroup: line.muscleGroup as string,
        })),
      );
      if (result.success) {
        setQuickNote("");
        setMuscleOverrides({});
      }
      showResult(
        result.success,
        result.success ? "Quick Note workouts saved." : result.error,
      );
    });
  }

  function saveStructured() {
    startTransition(async () => {
      const result = await addWorkout({
        ...form,
        rpe: Number(form.rpe),
      });
      if (result.success) {
        setForm(emptyDraft(latestDate));
      }
      showResult(result.success, result.success ? "Workout added." : result.error);
    });
  }

  function saveEdit() {
    if (editingId == null) {
      return;
    }
    startTransition(async () => {
      const result = await updateWorkout({
        id: editingId,
        ...editDraft,
        rpe: Number(editDraft.rpe),
      });
      if (result.success) {
        setEditingId(null);
      }
      showResult(
        result.success,
        result.success ? "Workout updated." : result.error,
      );
    });
  }

  function removeWorkout(id: number) {
    if (!window.confirm("Delete this workout?")) {
      return;
    }
    startTransition(async () => {
      const result = await deleteWorkout({ id });
      showResult(
        result.success,
        result.success ? "Workout deleted." : result.error,
      );
    });
  }

  function exportCsv() {
    const header = [
      "Date",
      "Exercise",
      "Sets x Reps x Weight",
      "RPE",
      "Muscle Group",
      "Total Volume",
    ];
    const rows = history.map((workout) =>
      [
        workout.date,
        workout.exercise,
        workout.setsRepsWeight,
        String(workout.rpe),
        workout.muscleGroup,
        String(workout.totalVolume),
      ]
        .map((value) => `"${value.replaceAll('"', '""')}"`)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "workouts.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader
        title="Workouts"
        description="Log with Quick Note or the structured form, then edit history."
      />

      {message ? (
        <p className="mb-4 rounded-2xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Tabs defaultValue="quick">
        <TabsList className="w-full">
          <TabsTrigger value="quick">Quick Note</TabsTrigger>
          <TabsTrigger value="structured">Structured Form</TabsTrigger>
        </TabsList>

        <TabsContent value="quick" className="mt-4">
          <Surface className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="quick-date">Session date</Label>
                <Input
                  id="quick-date"
                  type="date"
                  value={quickDate}
                  onChange={(event) => setQuickDate(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quick-rpe">Default RPE</Label>
                <Input
                  id="quick-rpe"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={quickRpe}
                  onChange={(event) => setQuickRpe(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-note">One exercise per line</Label>
              <Textarea
                id="quick-note"
                rows={6}
                placeholder={"Incline Barbell Bench 140lbs - 10, 10, 8\nBench Press 3x10x135lb\nPull Ups 3xfailure"}
                value={quickNote}
                onChange={(event) => setQuickNote(event.target.value)}
              />
            </div>

            {preview.lines.length > 0 ? (
              <>
                <div className="space-y-3 md:hidden">
                  {preview.lines.map((line, index) => {
                    const lineKey = `${index}:${line.raw}`;
                    const status = line.error
                      ? line.error
                      : line.unresolved
                        ? "Needs muscle group"
                        : line.inferredMuscleGroup
                          ? "Inferred"
                          : "Ready";
                    return (
                      <div
                        key={lineKey}
                        className="space-y-2 rounded-2xl border border-border p-3"
                      >
                        <p className="font-medium">{line.exercise || "—"}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {line.setsRepsWeight || "—"}
                        </p>
                        {line.unresolved ? (
                          <select
                            className={fieldClassName}
                            value={muscleOverrides[lineKey] ?? ""}
                            onChange={(event) =>
                              setMuscleOverrides((current) => ({
                                ...current,
                                [lineKey]: event.target.value,
                              }))
                            }
                          >
                            <option value="">Pick muscle</option>
                            {MUSCLE_OPTIONS.map((muscle) => (
                              <option key={muscle} value={muscle}>
                                {muscle}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <p className="text-sm">{line.muscleGroup}</p>
                        )}
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="tabular-nums">
                            {formatVolume(line.volume)}
                          </span>
                          <span className="text-muted-foreground">{status}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Exercise</TableHead>
                        <TableHead>Sets</TableHead>
                        <TableHead>Muscle</TableHead>
                        <TableHead>Volume</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.lines.map((line, index) => {
                        const lineKey = `${index}:${line.raw}`;
                        return (
                          <TableRow key={lineKey}>
                            <TableCell>{line.exercise || "—"}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {line.setsRepsWeight || "—"}
                            </TableCell>
                            <TableCell>
                              {line.unresolved ? (
                                <select
                                  className={fieldClassName}
                                  value={muscleOverrides[lineKey] ?? ""}
                                  onChange={(event) =>
                                    setMuscleOverrides((current) => ({
                                      ...current,
                                      [lineKey]: event.target.value,
                                    }))
                                  }
                                >
                                  <option value="">Pick muscle</option>
                                  {MUSCLE_OPTIONS.map((muscle) => (
                                    <option key={muscle} value={muscle}>
                                      {muscle}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                line.muscleGroup
                              )}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {formatVolume(line.volume)}
                            </TableCell>
                            <TableCell>
                              {line.error
                                ? line.error
                                : line.unresolved
                                  ? "Needs muscle group"
                                  : line.inferredMuscleGroup
                                    ? "Inferred"
                                    : "Ready"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Parsed lines appear here before save.
              </p>
            )}

            <Button
              type="button"
              onClick={saveQuickNote}
              disabled={pending || preview.unresolvedCount > 0 || preview.lines.length === 0}
            >
              Save Quick Note
            </Button>
          </Surface>
        </TabsContent>

        <TabsContent value="structured" className="mt-4">
          <Surface>
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void saveStructured();
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="form-date">Date</Label>
                <Input
                  id="form-date"
                  type="date"
                  value={form.date}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, date: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="form-exercise">Exercise</Label>
                <Input
                  id="form-exercise"
                  value={form.exercise}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      exercise: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="form-muscle">Muscle group</Label>
                <select
                  id="form-muscle"
                  className={fieldClassName}
                  value={form.muscleGroup}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      muscleGroup: event.target.value,
                    }))
                  }
                >
                  {MUSCLE_OPTIONS.map((muscle) => (
                    <option key={muscle} value={muscle}>
                      {muscle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="form-rpe">RPE</Label>
                <Input
                  id="form-rpe"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={form.rpe}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      rpe: Number(event.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="form-sets">Sets x Reps x Weight</Label>
                <Textarea
                  id="form-sets"
                  placeholder="3x10x135lb; 2x8x155lb"
                  value={form.setsRepsWeight}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      setsRepsWeight: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>
                  Add workout
                </Button>
              </div>
            </form>
          </Surface>
        </TabsContent>
      </Tabs>

      <Surface className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Workout history</h2>
          <Button type="button" variant="outline" onClick={exportCsv}>
            Export CSV
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            className={fieldClassName}
            value={muscleFilter}
            onChange={(event) => setMuscleFilter(event.target.value)}
          >
            <option value="All">All muscles</option>
            {[...new Set(workouts.map((workout) => workout.muscleGroup))]
              .sort()
              .map((muscle) => (
                <option key={muscle} value={muscle}>
                  {muscle}
                </option>
              ))}
          </select>
          <select
            className={fieldClassName}
            value={selectedExerciseFilter}
            onChange={(event) => setExerciseFilter(event.target.value)}
          >
            <option value="All">All exercises</option>
            {exercises.map((exercise) => (
              <option key={exercise} value={exercise}>
                {exercise}
              </option>
            ))}
          </select>
          <select
            className={fieldClassName}
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as SortOption)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No workouts match these filters.</p>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {pagedHistory.map((workout) => {
                const editing = editingId === workout.id;
                return (
                  <div
                    key={workout.id}
                    className="space-y-3 rounded-2xl border border-border p-3"
                  >
                    {editing ? (
                      <>
                        <WorkoutDraftFields
                          draft={editDraft}
                          idPrefix={`mobile-edit-${workout.id}`}
                          onChange={setEditDraft}
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            onClick={() => void saveEdit()}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">{workout.exercise}</p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {workout.date}
                            </p>
                          </div>
                          <p className="text-sm tabular-nums">
                            {formatVolume(workout.totalVolume)}
                          </p>
                        </div>
                        <p className="font-mono text-xs">{workout.setsRepsWeight}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          <span>{workout.muscleGroup}</span>
                          <span className="tabular-nums">RPE {workout.rpe}</span>
                          <span className="tabular-nums">
                            Avg {formatNumber(workout.avgWeight)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setEditingId(workout.id ?? null);
                              setEditDraft({
                                date: workout.date,
                                exercise: workout.exercise,
                                setsRepsWeight: workout.setsRepsWeight,
                                rpe: workout.rpe,
                                muscleGroup: workout.muscleGroup,
                              });
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() =>
                              workout.id && void removeWorkout(workout.id)
                            }
                          >
                            Delete
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Exercise</TableHead>
                    <TableHead>Sets</TableHead>
                    <TableHead>Muscle</TableHead>
                    <TableHead>RPE</TableHead>
                    <TableHead>Volume</TableHead>
                    <TableHead>Avg weight</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedHistory.map((workout) => {
                    const editing = editingId === workout.id;
                    return (
                      <TableRow key={workout.id}>
                        {editing ? (
                          <>
                            <TableCell>
                              <Input
                                type="date"
                                value={editDraft.date}
                                onChange={(event) =>
                                  setEditDraft((current) => ({
                                    ...current,
                                    date: event.target.value,
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={editDraft.exercise}
                                onChange={(event) =>
                                  setEditDraft((current) => ({
                                    ...current,
                                    exercise: event.target.value,
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={editDraft.setsRepsWeight}
                                onChange={(event) =>
                                  setEditDraft((current) => ({
                                    ...current,
                                    setsRepsWeight: event.target.value,
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <select
                                className={fieldClassName}
                                value={editDraft.muscleGroup}
                                onChange={(event) =>
                                  setEditDraft((current) => ({
                                    ...current,
                                    muscleGroup: event.target.value,
                                  }))
                                }
                              >
                                {MUSCLE_OPTIONS.map((muscle) => (
                                  <option key={muscle} value={muscle}>
                                    {muscle}
                                  </option>
                                ))}
                              </select>
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min={0}
                                max={10}
                                step={0.5}
                                value={editDraft.rpe}
                                onChange={(event) =>
                                  setEditDraft((current) => ({
                                    ...current,
                                    rpe: Number(event.target.value),
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {formatVolume(workout.totalVolume)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {formatNumber(workout.avgWeight)}
                            </TableCell>
                            <TableCell className="space-x-1">
                              <Button type="button" size="sm" onClick={() => void saveEdit()}>
                                Save
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setEditingId(null)}
                              >
                                Cancel
                              </Button>
                            </TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell className="tabular-nums">{workout.date}</TableCell>
                            <TableCell>{workout.exercise}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {workout.setsRepsWeight}
                            </TableCell>
                            <TableCell>{workout.muscleGroup}</TableCell>
                            <TableCell className="tabular-nums">{workout.rpe}</TableCell>
                            <TableCell className="tabular-nums">
                              {formatVolume(workout.totalVolume)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {formatNumber(workout.avgWeight)}
                            </TableCell>
                            <TableCell className="space-x-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingId(workout.id ?? null);
                                  setEditDraft({
                                    date: workout.date,
                                    exercise: workout.exercise,
                                    setsRepsWeight: workout.setsRepsWeight,
                                    rpe: workout.rpe,
                                    muscleGroup: workout.muscleGroup,
                                  });
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => workout.id && void removeWorkout(workout.id)}
                              >
                                Delete
                              </Button>
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {history.length > 0 ? (
          <TablePagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalItems={history.length}
            onPageChange={pagination.setPage}
          />
        ) : null}
      </Surface>
    </>
  );
}
