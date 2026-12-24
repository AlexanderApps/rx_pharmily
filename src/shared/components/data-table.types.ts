import type React from "react";

export type DataTableSortDirection = "asc" | "desc";

export interface DataTableSort {
  /** The `key` of the sorted column. */
  key: string;
  direction: DataTableSortDirection;
}

export type DataTableDensity = "compact" | "comfortable";

export interface DataTableColumn<T> {
  key: string;
  label: string;
  /** Default "left". "right" also switches plain text to tabular numerals. */
  align?: "left" | "right" | "center";
  /** Fixed width in px. Takes precedence over `flex`. */
  width?: number;
  /** Flex weight when `width` is not set. Default 1. */
  flex?: number;
  /** Minimum width in px, so a flexible column never collapses. */
  minWidth?: number;
  sortable?: boolean;
  /**
   * Hide the column when the CONTENT width (viewport minus sidebar) is below
   * a threshold: "regular" below 720px, "wide" below 900px.
   */
  hiddenBelow?: "regular" | "wide";
  /** Strings and numbers are wrapped in the body-sm text style. */
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Called on click, Enter or Space. Rows are not interactive without it. */
  onRowPress?: (row: T) => void;
  /** Controlled sort. Sorting itself is the caller's job (client or server). */
  sort?: DataTableSort | null;
  /** Receives the next sort (asc, then desc, then null = default order). */
  onSortChange?: (sort: DataTableSort | null) => void;
  /** `rowKey` of the row shown in a side panel; it is highlighted and aria-selected. */
  selectedKey?: string | null;
  loading?: boolean;
  /** Rendered inside the table frame when there are no rows and not loading. */
  emptyState?: React.ReactNode;
  /** Row height: compact 36, comfortable 48. Default "comfortable". */
  density?: DataTableDensity;
  accessibilityLabel: string;
}
