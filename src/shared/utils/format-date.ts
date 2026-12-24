/** "Mon D" (en-US) with a String() fallback; same output the list cards use. */
export function formatShortDate(value: Date | string): string {
  try {
    const date = typeof value === "string" ? new Date(value) : value;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return String(value);
  }
}

/** Epoch ms for sorting; invalid dates sort as 0. */
export function toTime(value: Date | string): number {
  const t = (typeof value === "string" ? new Date(value) : value).getTime();
  return Number.isNaN(t) ? 0 : t;
}
