/** Check intervals are written as `30s`, `5m` or `2h`; the form edits seconds. */
export function intervalSeconds(value: string | undefined): number | undefined {
  const m = /^(\d+)\s*(s|m|h)$/.exec((value ?? "").trim());
  if (!m) return undefined;
  const n = Number(m[1]);
  return m[2] === "h" ? n * 3600 : m[2] === "m" ? n * 60 : n;
}

export function formatInterval(seconds: number): string {
  const whole = Math.max(1, Math.round(seconds));
  if (whole % 3600 === 0) return `${whole / 3600}h`;
  if (whole % 60 === 0) return `${whole / 60}m`;
  return `${whole}s`;
}
