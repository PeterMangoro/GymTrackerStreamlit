"use client";

import { useMemo } from "react";

import { DualAxisChart, VioletAreaChart } from "@/components/charts";
import { Surface, fieldClassName } from "@/components/surface";
import {
  TablePagination,
  clampPage,
  slicePage,
} from "@/components/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { WorkoutRecord } from "@/lib/data-processing";
import {
  EXERCISE_METRICS,
  TIMEFRAMES,
  inTimeframe,
  listExercises,
  metricDelta,
  metricValue,
  summarizeSessions,
  toExerciseSessions,
  type ExerciseMetric,
  type Timeframe,
} from "@/lib/exercise-series";
import { formatNumber, formatVolume } from "@/lib/format";

const SESSIONS_PAGE_SIZE = 10;

export function ExercisesView({
  workouts,
  latestDate,
  exercise,
  timeframe,
  metric,
  page,
  onExerciseChange,
  onTimeframeChange,
  onMetricChange,
  onPageChange,
}: {
  workouts: WorkoutRecord[];
  latestDate: string | null;
  exercise: string;
  timeframe: Timeframe;
  metric: ExerciseMetric;
  page: number;
  onExerciseChange: (value: string) => void;
  onTimeframeChange: (value: Timeframe) => void;
  onMetricChange: (value: ExerciseMetric) => void;
  onPageChange: (page: number) => void;
}) {
  const exercises = useMemo(() => listExercises(workouts), [workouts]);

  const sessions = useMemo(() => {
    return toExerciseSessions(workouts, exercise).filter((session) =>
      inTimeframe(session.date, latestDate, timeframe),
    );
  }, [exercise, latestDate, timeframe, workouts]);

  const summary = summarizeSessions(sessions);
  const chartData = sessions.map((session) => ({
    date: session.date,
    value: metricValue(session, metric),
    avgWeight: session.avgWeight,
    totalReps: session.totalReps,
  }));
  const delta = metricDelta(chartData.map((point) => Number(point.value)));
  const newestFirst = [...sessions].reverse();
  const safePage = clampPage(page, newestFirst.length, SESSIONS_PAGE_SIZE);
  const pagedSessions = slicePage(newestFirst, safePage, SESSIONS_PAGE_SIZE);

  return (
    <>
      <Surface className="space-y-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="exercise-select">
              Exercise
            </label>
            <select
              id="exercise-select"
              className={fieldClassName}
              value={exercise}
              onChange={(event) => onExerciseChange(event.target.value)}
            >
              {exercises.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1">
            {TIMEFRAMES.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={timeframe === option ? "default" : "outline"}
                onClick={() => onTimeframeChange(option)}
              >
                {option}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {EXERCISE_METRICS.map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={metric === option ? "secondary" : "outline"}
              onClick={() => onMetricChange(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      </Surface>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Sessions", String(summary.sessions)],
          ["Average RPE", summary.sessions ? formatNumber(summary.avgRpe) : "—"],
          ["Max weight", summary.sessions ? `${formatNumber(summary.maxWeight)} lb` : "—"],
          ["Total volume", summary.sessions ? formatVolume(summary.totalVolume) : "—"],
        ].map(([label, value]) => (
          <Surface key={label} className="p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </Surface>
        ))}
      </div>

      <Surface className="mt-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-semibold">{metric} progression</h2>
          {delta == null ? (
            <Badge variant="outline">Need 2 sessions for a delta</Badge>
          ) : (
            <Badge variant={delta >= 0 ? "default" : "destructive"}>
              {delta >= 0 ? "+" : ""}
              {formatNumber(delta)} vs start of range
            </Badge>
          )}
        </div>
        {metric === "Weight vs Reps" ? (
          <DualAxisChart data={chartData} />
        ) : (
          <VioletAreaChart data={chartData} dataKey="value" name={metric} />
        )}
      </Surface>

      <Surface className="mt-4">
        <h2 className="mb-3 font-semibold">Sessions</h2>
        {newestFirst.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No sessions for this exercise in the selected timeframe.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Avg weight</TableHead>
                  <TableHead>Max weight</TableHead>
                  <TableHead>1RM</TableHead>
                  <TableHead>Reps</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>RPE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedSessions.map((session) => (
                  <TableRow key={`${session.date}-${session.id ?? session.exercise}`}>
                    <TableCell className="tabular-nums">{session.date}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatNumber(session.avgWeight)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatNumber(session.maxWeight)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatNumber(session.estimated1Rm)}
                    </TableCell>
                    <TableCell className="tabular-nums">{session.totalReps}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatVolume(session.totalVolume)}
                    </TableCell>
                    <TableCell className="tabular-nums">{session.rpe}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              page={safePage}
              pageSize={SESSIONS_PAGE_SIZE}
              totalItems={newestFirst.length}
              onPageChange={onPageChange}
            />
          </>
        )}
      </Surface>
    </>
  );
}
