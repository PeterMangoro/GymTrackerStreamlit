"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";

import type { NamedCount } from "@/lib/analytics";

export function MuscleRadar({ data }: { data: NamedCount[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">No muscle distribution yet.</p>;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="name"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <Radar
            dataKey="count"
            stroke="#F97316"
            fill="#F97316"
            fillOpacity={0.35}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
