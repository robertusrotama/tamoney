export function Delta({ value, invert }: { value: number | null; invert?: boolean }) {
  if (value === null) return <span className="text-on-surface-variant">—</span>;
  const good = invert ? value <= 0 : value >= 0;
  return (
    <span className={`text-[13px] font-medium tabular-nums ${good ? "text-positive" : "text-negative"}`}>
      {value >= 0 ? "↑" : "↓"} {Math.abs(Math.round(value * 100))}%
    </span>
  );
}
