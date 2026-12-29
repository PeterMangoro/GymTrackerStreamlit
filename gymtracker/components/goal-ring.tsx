import { formatNumber } from "@/lib/format";

export function GoalRing({
  completedDays,
  targetDays,
}: {
  completedDays: number;
  targetDays: number;
}) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const progress = targetDays > 0 ? Math.min(completedDays / targetDays, 1) : 0;
  const offset = circumference * (1 - progress);

  return (
    <div className="relative size-28">
      <svg viewBox="0 0 108 108" className="size-28 -rotate-90">
        <circle
          cx="54"
          cy="54"
          r={radius}
          fill="none"
          className="stroke-muted"
          strokeWidth="10"
        />
        <circle
          cx="54"
          cy="54"
          r={radius}
          fill="none"
          className="stroke-primary"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold tabular-nums">
          {completedDays}/{targetDays}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          days
        </span>
      </div>
      <span className="sr-only">
        Weekly goal {formatNumber(progress * 100, 0)} percent complete
      </span>
    </div>
  );
}
