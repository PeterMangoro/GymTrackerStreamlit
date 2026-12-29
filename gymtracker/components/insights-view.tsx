"use client";

import { useMemo } from "react";

import {
  SimpleBarChart,
  StackedVolumeChart,
  TrendLineChart,
} from "@/components/charts";
import { PageHeader, Surface } from "@/components/surface";
import {
  TablePagination,
  slicePage,
  useTablePagination,
} from "@/components/table-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VolumeHeatmap } from "@/components/volume-heatmap";
import type { AnalyticsSnapshot } from "@/lib/analytics";
import { HIGH_RPE_THRESHOLD } from "@/lib/constants";
import { formatNumber, formatVolume } from "@/lib/format";

function weeklyVolumeRows(snapshot: AnalyticsSnapshot) {
  const keys = [
    ...new Set(snapshot.weeklyVolume.map((row) => row.muscleGroup)),
  ].sort();
  const weeks = [...new Set(snapshot.weeklyVolume.map((row) => row.weekStart))];
  const data = weeks.map((weekStart) => {
    const row: Record<string, string | number> = { weekStart };
    for (const key of keys) {
      row[key] = 0;
    }
    for (const item of snapshot.weeklyVolume.filter(
      (entry) => entry.weekStart === weekStart,
    )) {
      row[item.muscleGroup] = item.volume;
    }
    return row;
  });
  return { data, keys };
}

export function InsightsView({ snapshot }: { snapshot: AnalyticsSnapshot }) {
  const weekly = useMemo(() => weeklyVolumeRows(snapshot), [snapshot]);
  const imbalancePagination = useTablePagination(
    snapshot.imbalance.length,
    10,
    snapshot.latestDate ?? "empty",
  );
  const recordsPagination = useTablePagination(
    snapshot.personalRecords.length,
    10,
    snapshot.latestDate ?? "empty",
  );
  const rpePagination = useTablePagination(
    snapshot.fatigue.recentRpe.length,
    10,
    snapshot.latestDate ?? "empty",
  );
  const pagedImbalance = slicePage(
    snapshot.imbalance,
    imbalancePagination.page,
    imbalancePagination.pageSize,
  );
  const pagedRecords = slicePage(
    snapshot.personalRecords,
    recordsPagination.page,
    recordsPagination.pageSize,
  );
  const pagedRecentRpe = slicePage(
    snapshot.fatigue.recentRpe,
    rpePagination.page,
    rpePagination.pageSize,
  );

  if (!snapshot.latestDate) {
    return (
      <>
        <PageHeader title="Insights" description="PRs, balance, volume, and recovery." />
        <Surface>
          <p className="text-sm text-muted-foreground">No workout data found.</p>
        </Surface>
      </>
    );
  }

  const fatigueCopy =
    snapshot.fatigue.warning === "recovery"
      ? `Recovery warning: ${snapshot.fatigue.maxConsecutiveHighRpe} consecutive sessions with RPE > ${HIGH_RPE_THRESHOLD}.`
      : snapshot.fatigue.warning === "streak"
        ? `High intensity streak: ${snapshot.fatigue.maxConsecutiveHighRpe} consecutive sessions with RPE > ${HIGH_RPE_THRESHOLD}.`
        : "Training intensity appears manageable.";

  return (
    <>
      <PageHeader
        title="Insights"
        description={`Anchored to latest workout date ${snapshot.latestDate}.`}
      />

      <Tabs defaultValue="balance">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="balance">Progress & Balance</TabsTrigger>
          <TabsTrigger value="prs">Set & Rep PRs</TabsTrigger>
          <TabsTrigger value="weekly">Weekly/Monthly</TabsTrigger>
          <TabsTrigger value="intensity">Intensity & Recovery</TabsTrigger>
        </TabsList>

        <TabsContent value="balance" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Muscle group imbalance</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Muscle group</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>Share</TableHead>
                  <TableHead>Remark</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedImbalance.map((row) => (
                  <TableRow key={row.muscleGroup}>
                    <TableCell>{row.muscleGroup}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatVolume(row.volume)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatNumber(row.percentage)}%
                    </TableCell>
                    <TableCell
                      className={
                        row.remark.includes("Very high") || row.remark.includes("Low")
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }
                    >
                      {row.remark}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              page={imbalancePagination.page}
              pageSize={imbalancePagination.pageSize}
              totalItems={snapshot.imbalance.length}
              onPageChange={imbalancePagination.setPage}
            />
          </Surface>

          <Surface>
            <h2 className="mb-3 font-semibold">Top 5 most trained exercises</h2>
            <SimpleBarChart
              data={snapshot.topExercises.map((item) => ({
                name: item.name,
                count: item.count,
              }))}
              dataKey="count"
              nameKey="name"
              color="#8B5CF6"
              layout="vertical"
            />
          </Surface>

          <Surface>
            <h2 className="mb-3 font-semibold">Undertrained exercises</h2>
            {snapshot.undertrainedExercises.length === 0 ? (
              <p className="text-sm text-emerald-600 dark:text-emerald-400">
                All exercises have been trained recently.
              </p>
            ) : (
              <p className="text-sm text-amber-600 dark:text-amber-400">
                Not trained in the last 4 weeks:{" "}
                {snapshot.undertrainedExercises.join(", ")}
              </p>
            )}
          </Surface>
        </TabsContent>

        <TabsContent value="prs" className="mt-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Set and rep personal records</h2>
            {snapshot.personalRecords.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No set and rep PR data available.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exercise</TableHead>
                    <TableHead>Weight</TableHead>
                    <TableHead>Max reps</TableHead>
                    <TableHead>Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedRecords.map((record) => (
                    <TableRow
                      key={`${record.exercise}-${record.weight}-${record.maxReps}`}
                    >
                      <TableCell>{record.exercise}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatNumber(record.weight)} lb
                      </TableCell>
                      <TableCell className="tabular-nums">{record.maxReps}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatNumber(record.score, 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {snapshot.personalRecords.length > 0 ? (
              <TablePagination
                page={recordsPagination.page}
                pageSize={recordsPagination.pageSize}
                totalItems={snapshot.personalRecords.length}
                onPageChange={recordsPagination.setPage}
              />
            ) : null}
          </Surface>
        </TabsContent>

        <TabsContent value="weekly" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Weekly training volume by muscle group</h2>
            <StackedVolumeChart data={weekly.data} keys={weekly.keys} />
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">Workout volume heatmap</h2>
            <VolumeHeatmap days={snapshot.heatmap} />
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">Weekly average RPE</h2>
            <TrendLineChart
              data={snapshot.weeklyRpe}
              dataKey="rpe"
              name="Weekly RPE"
              color="#F97316"
              warningY={HIGH_RPE_THRESHOLD}
            />
          </Surface>
        </TabsContent>

        <TabsContent value="intensity" className="mt-4 space-y-4">
          <Surface>
            <h2 className="mb-3 font-semibold">Intensity zones</h2>
            <SimpleBarChart
              data={snapshot.intensityZones.map((item) => ({
                name: item.name,
                count: item.count,
              }))}
              dataKey="count"
              nameKey="name"
              color="#F97316"
            />
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">Fatigue and recovery</h2>
            <p
              className={
                snapshot.fatigue.warning === "ok"
                  ? "text-sm text-emerald-600 dark:text-emerald-400"
                  : snapshot.fatigue.warning === "streak"
                    ? "text-sm text-amber-600 dark:text-amber-400"
                    : "text-sm text-rose-600 dark:text-rose-400"
              }
            >
              {fatigueCopy}
            </p>
          </Surface>
          <Surface>
            <h2 className="mb-3 font-semibold">Recent RPE trend</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Exercise</TableHead>
                  <TableHead>RPE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRecentRpe.map((row, index) => (
                  <TableRow key={`${row.date}-${row.exercise}-${index}`}>
                    <TableCell className="tabular-nums">{row.date}</TableCell>
                    <TableCell>{row.exercise}</TableCell>
                    <TableCell className="tabular-nums">{row.rpe}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              page={rpePagination.page}
              pageSize={rpePagination.pageSize}
              totalItems={snapshot.fatigue.recentRpe.length}
              onPageChange={rpePagination.setPage}
            />
          </Surface>
        </TabsContent>
      </Tabs>
    </>
  );
}
