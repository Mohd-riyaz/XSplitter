/** Compact relative time for tight rows: "45s", "17m", "5h", "3d", "Mar 4". */
export function shortAgo(date: Date): string {
  const s = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
