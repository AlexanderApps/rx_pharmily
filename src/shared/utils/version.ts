/** "1.2.0", "1.2" or "1". */
export function isVersion(value: string): boolean {
  return /^\d+(\.\d+){0,2}$/.test(value);
}

/** True when `version` is older than `minimum`. An unreadable version is never "older", so a mistake can't lock anyone out. */
export function isOlderVersion(version: string, minimum: string): boolean {
  if (!isVersion(version) || !isVersion(minimum)) return false;
  const a = version.split(".").map(Number);
  const b = minimum.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference !== 0) return difference < 0;
  }
  return false;
}
