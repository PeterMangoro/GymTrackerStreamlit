"use client";

import { useMemo } from "react";

import { TrendLineChart } from "@/components/charts";
import { Surface, fieldClassName } from "@/components/surface";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enrichWorkouts, type WorkoutRecord } from "@/lib/data-processing";
import { dailyProgress, listExercises } from "@/lib/exercise-series";

export function ProgressView({
  workouts,
  earliestDate,
  latestDate,
  startDate,
  endDate,
  exercise,
  onStartDateChange,
  onEndDateChange,
  onExerciseChange,
}: {
  workouts: WorkoutRecord[];
  earliestDate: string | null;
  latestDate: string | null;
  startDate: string;
  endDate: string;
  exercise: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onExerciseChange: (value: string) => void;
}) {
  const exercises = useMemo(() => listExercises(workouts), [workouts]);

  const filtered = useMemo(() => {
    return enrichWorkouts(workouts).filter((workout) => {
      const inRange =
        (!startDate || workout.date >= startDate) &&
        (!endDate || workout.date <= endDate);
      const exerciseOk = exercise === "All" || workout.exercise === exercise;
      return inRange && exerciseOk;
    });
  }, [endDate, exercise, startDate, workouts]);

  const series = dailyProgress(filtered);

  return (
    <>
      <Surface className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="progress-start">Start date</Label>
          <Input
            id="progress-start"
            type="date"
            min={earliestDate ?? undefined}
            max={endDate || latestDate || undefined}
            value={startDate}
            onChange={(event) => onStartDateChange(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="progress-end">End date</Label>
          <Input
            id="progress-end"
            type="date"
            min={startDate || earliestDate || undefined}
            max={latestDate ?? undefined}
            value={endDate}
            onChange={(event) => onEndDateChange(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="progress-exercise">Exercise</Label>
          <select
            id="progress-exercise"
            className={fieldClassName}
            value={exercise}
            onChange={(event) => onExerciseChange(event.target.value)}
          >
            <option value="All">All</option>
            {exercises.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </Surface>

      {series.length === 0 ? (
        <Surface className="mt-4">
          <p className="text-sm text-muted-foreground">
            No workouts match this date range and exercise.
          </p>
        </Surface>
      ) : (
        <>
          <Surface className="mt-4">
            <h2 className="mb-3 font-semibold">Daily training volume</h2>
            <TrendLineChart
              data={series}
              dataKey="volume"
              name="Volume"
              color="#F97316"
            />
          </Surface>
          <Surface className="mt-4">
            <h2 className="mb-3 font-semibold">Average RPE</h2>
            <TrendLineChart data={series} dataKey="rpe" name="RPE" color="#F59E0B" />
          </Surface>
          {exercise !== "All" ? (
            <Surface className="mt-4">
              <h2 className="mb-3 font-semibold">Average weight progression</h2>
              <TrendLineChart
                data={series}
                dataKey="avgWeight"
                name="Avg weight"
                color="#8B5CF6"
              />
            </Surface>
          ) : (
            <Surface className="mt-4">
              <p className="text-sm text-muted-foreground">
                Select an exercise to chart average weight progression.
              </p>
            </Surface>
          )}
        </>
      )}
    </>
  );
}
