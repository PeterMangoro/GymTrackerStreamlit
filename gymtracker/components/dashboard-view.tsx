"use client";

import { useMemo, useState } from "react";

import { GoalRing } from "@/components/goal-ring";
import { MuscleBody } from "@/components/muscle-body";
import { MuscleRadar } from "@/components/muscle-radar";
import { PageHeader, Surface } from "@/components/surface";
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
import {
  TablePagination,
  slicePage,
  useTablePagination,
} from "@/components/table-pagination";
import { VolumeHeatmap } from "@/components/volume-heatmap";
import type { AnalyticsSnapshot } from "@/lib/analytics";
import {
  enrichWorkouts,
  expandMuscleGroups,
  groupedMuscleGroup,
  type WorkoutRecord,
} from "@/lib/data-processing";
import { formatNumber, formatVolume } from "@/lib/format";

function matchesGroupedMuscle(
  muscleGroup: string,
  grouped: string,
  selected: string,
): boolean {
  if (grouped === selected || muscleGroup === selected) {
    return true;
  }
  return expandMuscleGroups(muscleGroup).some(
    (group) => group === selected || groupedMuscleGroup(group) === selected,
  );
}

export function DashboardView({
  snapshot,
  workouts,
}: {
  snapshot: AnalyticsSnapshot;
  workouts: WorkoutRecord[];
}) {
  const [radarMode, setRadarMode] = useState<"grouped" | "detailed">("grouped");
  const [muscleFilter, setMuscleFilter] = useState<string | null>(null);

  const recent = useMemo(() => {
    const rows = enrichWorkouts(workouts);
    const filtered = muscleFilter
      ? rows.filter((workout) =>
          matchesGroupedMuscle(
            workout.muscleGroup,
            workout.groupedMuscleGroup,
            muscleFilter,
          ),
        )
      : rows;
    return [...filtered].reverse();
  }, [muscleFilter, workouts]);
  const pagination = useTablePagination(recent.length, 10, muscleFilter ?? "all");
  const pagedRecent = slicePage(recent, pagination.page, pagination.pageSize);

  if (!snapshot.latestDate) {
    return (
      <>
        <PageHeader title="Dashboard" description="Log a workout to see your training overview." />
        <Surface>
          <p className="text-sm text-muted-foreground">No workout data found.</p>
        </Surface>
      </>
    );
  }

  const radarData =
    radarMode === "grouped" ? snapshot.radar.grouped : snapshot.radar.detailed;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Anchored to latest workout date ${snapshot.latestDate}.`}
      />

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <Surface className="flex items-center gap-4">
          <GoalRing
            completedDays={snapshot.weeklyGoal.completedDays}
            targetDays={snapshot.weeklyGoal.targetDays}
          />
          <div>
            <p className="text-sm text-muted-foreground">Weekly goal</p>
            <p className="text-lg font-semibold">
              {snapshot.weeklyGoal.targetDays} training days
            </p>
            <Badge variant={snapshot.weeklyGoal.met ? "default" : "secondary"} className="mt-2">
              Streak {snapshot.streakWeeks} week{snapshot.streakWeeks === 1 ? "" : "s"}
            </Badge>
          </div>
        </Surface>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Workout days", String(snapshot.workoutDays)],
            ["Avg workouts/day", formatNumber(snapshot.avgWorkoutsPerDay)],
            ["Muscle groups/week", formatNumber(snapshot.muscleGroupsPerWeek)],
            ["Average RPE", formatNumber(snapshot.avgRpe)],
          ].map(([label, value]) => (
            <Surface key={label} className="p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
            </Surface>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Surface>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Muscle distribution</h2>
            <div className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant={radarMode === "grouped" ? "default" : "outline"}
                onClick={() => setRadarMode("grouped")}
              >
                Grouped
              </Button>
              <Button
                type="button"
                size="sm"
                variant={radarMode === "detailed" ? "default" : "outline"}
                onClick={() => setRadarMode("detailed")}
              >
                Detailed
              </Button>
            </div>
          </div>
          <MuscleRadar data={radarData} />
        </Surface>

        <Surface>
          <h2 className="mb-3 font-semibold">Recovering muscles</h2>
          <MuscleBody
            recovery={snapshot.recovery}
            selected={muscleFilter}
            onSelect={setMuscleFilter}
          />
        </Surface>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Surface>
          <h2 className="mb-3 font-semibold">Workout volume heatmap</h2>
          <VolumeHeatmap days={snapshot.heatmap} />
        </Surface>

        <Surface>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Recent workouts</h2>
            {muscleFilter ? (
              <Badge variant="outline">{muscleFilter}</Badge>
            ) : null}
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No recent workouts match this muscle group.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Exercise</TableHead>
                  <TableHead>Muscle</TableHead>
                  <TableHead>RPE</TableHead>
                  <TableHead>Volume</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRecent.map((workout) => (
                  <TableRow key={workout.id}>
                    <TableCell className="tabular-nums">{workout.date}</TableCell>
                    <TableCell>{workout.exercise}</TableCell>
                    <TableCell>{workout.muscleGroup}</TableCell>
                    <TableCell className="tabular-nums">{workout.rpe}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatVolume(workout.totalVolume)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {recent.length > 0 ? (
            <TablePagination
              page={pagination.page}
              pageSize={pagination.pageSize}
              totalItems={recent.length}
              onPageChange={pagination.setPage}
            />
          ) : null}
        </Surface>
      </div>
    </>
  );
}
