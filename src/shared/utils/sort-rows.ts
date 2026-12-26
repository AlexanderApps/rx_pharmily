export interface Sort {
  key: string;
  isDown: boolean;
}

export type SortValue = string | number | null | undefined;

/** A sorted copy. Rows with nothing to sort by go last, whichever way it is sorted. */
export function sortRows<T>(rows: readonly T[], valueOf: (row: T) => SortValue, isDown: boolean): T[] {
  return [...rows].sort((first, second) => {
    const a = valueOf(first);
    const b = valueOf(second);
    if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
    const order =
      typeof a === "number" && typeof b === "number"
        ? a - b
        : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
    return isDown ? -order : order;
  });
}
