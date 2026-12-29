import type { HeatmapDay } from "@/lib/analytics";
import { parseIsoDate } from "@/lib/dates";
import { formatVolume } from "@/lib/format";

export function VolumeHeatmap({ days }: { days: HeatmapDay[] }) {
  if (days.length === 0) {
    return <p className="text-sm text-muted-foreground">No heatmap data yet.</p>;
  }

  const maxVolume = Math.max(...days.map((day) => day.volume), 1);
  const firstWeekday = parseIsoDate(days[0].date).getUTCDay();
  const mondayOffset = firstWeekday === 0 ? 6 : firstWeekday - 1;
  const cells: Array<HeatmapDay | null> = [
    ...Array.from({ length: mondayOffset }, () => null),
    ...days,
  ];

  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground">
        {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) {
            return <div key={`empty-${index}`} className="aspect-square rounded-md" />;
          }
          const intensity = day.volume / maxVolume;
          return (
            <div
              key={day.date}
              title={`${day.date}: ${day.workouts} workouts, ${formatVolume(day.volume)}`}
              className="aspect-square rounded-md border border-border"
              style={{
                backgroundColor:
                  day.workouts === 0 && day.volume === 0
                    ? "transparent"
                    : `color-mix(in srgb, #F97316 ${Math.round(18 + intensity * 82)}%, transparent)`,
              }}
            />
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Darker orange means higher training volume. Range {days[0].date} to {days[days.length - 1].date}.
      </p>
    </div>
  );
}
