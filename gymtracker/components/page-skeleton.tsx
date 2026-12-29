export function PageSkeleton({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-3xl bg-muted" />
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
