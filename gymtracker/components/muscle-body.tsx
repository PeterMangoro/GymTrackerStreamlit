"use client";

import type { ReactNode } from "react";

import type { MuscleRecovery, RecoveryStatus } from "@/lib/analytics";
import { recoveryLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_FILL: Record<RecoveryStatus, string> = {
  ready: "#10B981",
  recovering: "#F59E0B",
  trained_today: "#F97316",
};

type MuscleBodyProps = {
  recovery: MuscleRecovery[];
  selected: string | null;
  onSelect: (muscleGroup: string | null) => void;
};

function fillFor(recovery: MuscleRecovery[], muscleGroup: string): string {
  const match = recovery.find((item) => item.muscleGroup === muscleGroup);
  return STATUS_FILL[match?.status ?? "ready"];
}

function Region({
  muscleGroup,
  selected,
  onSelect,
  recovery,
  children,
}: {
  muscleGroup: string;
  selected: string | null;
  onSelect: (muscleGroup: string | null) => void;
  recovery: MuscleRecovery[];
  children: ReactNode;
}) {
  const active = selected === muscleGroup;
  return (
    <g
      fill={fillFor(recovery, muscleGroup)}
      fillOpacity={selected && !active ? 0.28 : 0.92}
      stroke={active ? "#F97316" : "rgba(0,0,0,0.12)"}
      strokeWidth={active ? 2 : 0.8}
      className="cursor-pointer"
      role="button"
      tabIndex={0}
      aria-label={`${muscleGroup}${active ? ", selected" : ""}`}
      onClick={() => onSelect(active ? null : muscleGroup)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(active ? null : muscleGroup);
        }
      }}
    >
      <title>{muscleGroup}</title>
      {children}
    </g>
  );
}

function Silhouette() {
  return (
    <g className="fill-muted stroke-border" strokeWidth="1.4">
      <circle cx="60" cy="22" r="12" />
      <rect x="46" y="38" width="28" height="62" rx="12" />
      <rect x="24" y="42" width="16" height="52" rx="8" />
      <rect x="80" y="42" width="16" height="52" rx="8" />
      <rect x="46" y="102" width="12" height="78" rx="6" />
      <rect x="62" y="102" width="12" height="78" rx="6" />
    </g>
  );
}

export function MuscleBody({ recovery, selected, onSelect }: MuscleBodyProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-center gap-3 sm:gap-6">
        <div className="text-center">
          <p className="mb-1 text-xs text-muted-foreground">Front</p>
          <svg viewBox="0 0 120 190" className="h-52 w-[7.5rem] sm:h-56 sm:w-32" role="img" aria-label="Front muscle recovery map">
            <Silhouette />
            <Region muscleGroup="Shoulders" selected={selected} onSelect={onSelect} recovery={recovery}>
              <ellipse cx="38" cy="46" rx="16" ry="12" />
              <ellipse cx="82" cy="46" rx="16" ry="12" />
            </Region>
            <Region muscleGroup="Chest" selected={selected} onSelect={onSelect} recovery={recovery}>
              <ellipse cx="52" cy="62" rx="13" ry="15" />
              <ellipse cx="68" cy="62" rx="13" ry="15" />
            </Region>
            <Region muscleGroup="Arms" selected={selected} onSelect={onSelect} recovery={recovery}>
              <rect x="22" y="48" width="18" height="44" rx="8" />
              <rect x="80" y="48" width="18" height="44" rx="8" />
            </Region>
            <Region muscleGroup="Legs" selected={selected} onSelect={onSelect} recovery={recovery}>
              <rect x="44" y="104" width="14" height="74" rx="6" />
              <rect x="62" y="104" width="14" height="74" rx="6" />
            </Region>
          </svg>
        </div>
        <div className="text-center">
          <p className="mb-1 text-xs text-muted-foreground">Back</p>
          <svg viewBox="0 0 120 190" className="h-52 w-[7.5rem] sm:h-56 sm:w-32" role="img" aria-label="Back muscle recovery map">
            <Silhouette />
            <Region muscleGroup="Shoulders" selected={selected} onSelect={onSelect} recovery={recovery}>
              <ellipse cx="38" cy="46" rx="16" ry="12" />
              <ellipse cx="82" cy="46" rx="16" ry="12" />
            </Region>
            <Region muscleGroup="Back" selected={selected} onSelect={onSelect} recovery={recovery}>
              <path d="M46 48h28c3 12 3 32 0 46H46c-3-14-3-34 0-46z" />
            </Region>
            <Region muscleGroup="Arms" selected={selected} onSelect={onSelect} recovery={recovery}>
              <rect x="22" y="48" width="18" height="44" rx="8" />
              <rect x="80" y="48" width="18" height="44" rx="8" />
            </Region>
            <Region muscleGroup="Legs" selected={selected} onSelect={onSelect} recovery={recovery}>
              <rect x="44" y="104" width="14" height="74" rx="6" />
              <rect x="62" y="104" width="14" height="74" rx="6" />
            </Region>
          </svg>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {recovery.map((item) => (
          <button
            key={item.muscleGroup}
            type="button"
            onClick={() =>
              onSelect(selected === item.muscleGroup ? null : item.muscleGroup)
            }
            className={cn(
              "flex min-h-11 items-center justify-between rounded-2xl border border-border px-3 py-2 text-left text-sm",
              selected === item.muscleGroup && "border-primary bg-primary/10",
            )}
          >
            <span className="font-medium">{item.muscleGroup}</span>
            <span className="text-xs text-muted-foreground">
              {recoveryLabel(item.status)}
              {item.daysSince != null ? ` · ${item.daysSince}d` : ""}
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Green is ready, amber is recovering, orange was trained on the latest workout date. Click a region to filter recent workouts.
      </p>
    </div>
  );
}
