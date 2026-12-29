export function formatNumber(value: number, digits = 1): string {
  return value.toLocaleString("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: Number.isInteger(value) ? 0 : Math.min(digits, 1),
  });
}

export function formatVolume(value: number): string {
  return `${formatNumber(value, 0)} lb`;
}

export function recoveryLabel(status: "ready" | "recovering" | "trained_today"): string {
  if (status === "trained_today") {
    return "Trained today";
  }
  if (status === "recovering") {
    return "Recovering";
  }
  return "Ready";
}
