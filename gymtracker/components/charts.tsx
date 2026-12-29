"use client";

import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 11 };
const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  color: "var(--foreground)",
};

const STACK_COLORS = [
  "#F97316",
  "#8B5CF6",
  "#10B981",
  "#F59E0B",
  "#F43F5E",
  "#38BDF8",
  "#A3E635",
  "#FB7185",
  "#818CF8",
  "#2DD4BF",
];

function ChartFrame({
  children,
  empty,
}: {
  children: ReactNode;
  empty: boolean;
}) {
  if (empty) {
    return (
      <p className="text-sm text-muted-foreground">No chart data for this filter.</p>
    );
  }
  return <div className="h-72 w-full">{children}</div>;
}

export function VioletAreaChart({
  data,
  dataKey,
  name,
}: {
  data: Array<Record<string, string | number>>;
  dataKey: string;
  name: string;
}) {
  return (
    <ChartFrame empty={data.length === 0}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="violetFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={AXIS_TICK} />
          <YAxis tick={AXIS_TICK} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area
            type="monotone"
            dataKey={dataKey}
            name={name}
            stroke="#8B5CF6"
            fill="url(#violetFill)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function DualAxisChart({
  data,
}: {
  data: Array<{ date: string; avgWeight: number; totalReps: number }>;
}) {
  return (
    <ChartFrame empty={data.length === 0}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={AXIS_TICK} />
          <YAxis yAxisId="left" tick={AXIS_TICK} />
          <YAxis yAxisId="right" orientation="right" tick={AXIS_TICK} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend />
          <Area
            yAxisId="left"
            type="monotone"
            dataKey="avgWeight"
            name="Avg weight"
            stroke="#8B5CF6"
            fill="#8B5CF6"
            fillOpacity={0.2}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="totalReps"
            name="Total reps"
            stroke="#F97316"
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function TrendLineChart({
  data,
  dataKey,
  name,
  color,
  warningY,
}: {
  data: Array<Record<string, string | number>>;
  dataKey: string;
  name: string;
  color: string;
  warningY?: number;
}) {
  const xKey = data[0] && "weekStart" in data[0] ? "weekStart" : "date";
  return (
    <ChartFrame empty={data.length === 0}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey={xKey} tick={AXIS_TICK} />
          <YAxis tick={AXIS_TICK} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          {warningY != null ? (
            <ReferenceLine
              y={warningY}
              stroke="#F43F5E"
              strokeDasharray="4 4"
              label={{ value: "High RPE", fill: "#F43F5E", fontSize: 11 }}
            />
          ) : null}
          <Line
            type="monotone"
            dataKey={dataKey}
            name={name}
            stroke={color}
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function SimpleBarChart({
  data,
  dataKey,
  nameKey,
  color,
  layout = "horizontal",
}: {
  data: Array<Record<string, string | number>>;
  dataKey: string;
  nameKey: string;
  color: string;
  layout?: "horizontal" | "vertical";
}) {
  return (
    <ChartFrame empty={data.length === 0}>
      <ResponsiveContainer width="100%" height="100%">
        {layout === "vertical" ? (
          <BarChart data={data} layout="vertical" margin={{ left: 24 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis type="number" tick={AXIS_TICK} />
            <YAxis type="category" dataKey={nameKey} tick={AXIS_TICK} width={110} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Bar dataKey={dataKey} fill={color} radius={[0, 8, 8, 0]} />
          </BarChart>
        ) : (
          <BarChart data={data}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey={nameKey} tick={AXIS_TICK} />
            <YAxis tick={AXIS_TICK} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Bar dataKey={dataKey} fill={color} radius={[8, 8, 0, 0]} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function StackedVolumeChart({
  data,
  keys,
}: {
  data: Array<Record<string, string | number>>;
  keys: string[];
}) {
  return (
    <ChartFrame empty={data.length === 0 || keys.length === 0}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="weekStart" tick={AXIS_TICK} />
          <YAxis tick={AXIS_TICK} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend />
          {keys.map((key, index) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="volume"
              fill={STACK_COLORS[index % STACK_COLORS.length]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
