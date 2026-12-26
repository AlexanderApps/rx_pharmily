import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text";
import { webProps } from "./web-props";

// The pieces of a table on large screens. DataTable puts them together for lists of
// records. A table people type in uses them directly, with CellInput.

export interface CellSize {
  /** Its share of the width that is left over. */
  grow?: number;
  /** Or a fixed width, for numbers and dates. */
  width?: number;
  isEnd?: boolean;
}

const sizeOf = ({ grow, width }: CellSize) =>
  width ? { width, flexGrow: 0, flexShrink: 0 } : { flexGrow: grow ?? 1, flexShrink: 1, flexBasis: 0, minWidth: 0 };

export function TableBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View role="table" aria-label={label} className="rounded-xl border border-line bg-surface">
      {children}
    </View>
  );
}

/** Stays in view while a long table scrolls under it. `isInCard` is for one from edge to edge of a form's card. */
export function TableHead({ isInCard = false, children }: { isInCard?: boolean; children: ReactNode }) {
  return (
    <View
      role="row"
      className={`min-h-8 flex-row items-center gap-3 border-b border-line bg-page web:sticky web:top-0 web:z-10 ${isInCard ? "border-t px-[18px]" : "rounded-t-xl px-4"}`}
    >
      {children}
    </View>
  );
}

interface HeadCellProps extends CellSize {
  /** The heading, unless `children` draws it. */
  label?: string;
  sorted?: "ascending" | "descending" | "none";
  children?: ReactNode;
}

export function HeadCell({ label, sorted, children, ...size }: HeadCellProps) {
  return (
    <View
      role="columnheader"
      style={sizeOf(size)}
      className={size.isEnd ? "items-end" : "items-start"}
      {...webProps({ "aria-sort": sorted })}
    >
      {children ?? (
        <Text kind="small" tone="faint" numberOfLines={1} className="font-medium">
          {label}
        </Text>
      )}
    </View>
  );
}

export function Cell({ children, isShowOnly = false, ...size }: CellSize & { isShowOnly?: boolean; children?: ReactNode }) {
  return (
    <View
      role="cell"
      style={sizeOf(size)}
      className={`${size.isEnd ? "items-end" : "items-start"} ${isShowOnly ? "pointer-events-none" : ""}`}
    >
      {typeof children === "string" || typeof children === "number" ? (
        <Text className="max-w-full tabular-nums" numberOfLines={2}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

/** For tables with fixed content. A record that opens uses DataTable. */
export function TableRow({ isLast = false, children }: { isLast?: boolean; children: ReactNode }) {
  return (
    <View role="row" className={`min-h-[46px] flex-row items-center gap-3 px-4 py-1.5 ${isLast ? "" : "border-b border-line"}`}>
      {children}
    </View>
  );
}
