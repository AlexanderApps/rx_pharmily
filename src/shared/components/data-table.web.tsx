import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, type LayoutChangeEvent, type ViewStyle } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { useContentWidth } from "@/shared/hooks/use-content-width";
import { Radii } from "@/shared/constants/radii";
import { Typography } from "@/shared/constants/typography";
import { focusRingStyle } from "@/shared/constants/state-layer";
import { noSelectStyle } from "@/shared/constants/text-selection";
import Skeleton from "@/shared/components/skeleton";
import type {
  DataTableColumn,
  DataTableProps,
  DataTableSort,
} from "@/shared/components/data-table.types";

export type {
  DataTableColumn,
  DataTableDensity,
  DataTableProps,
  DataTableSort,
  DataTableSortDirection,
} from "@/shared/components/data-table.types";

const ROW_HEIGHT = { compact: 36, comfortable: 48 } as const;
const HEADER_HEIGHT = 36;
const SKELETON_ROWS = 8;
const CELL_PADDING_X = 12;

// hiddenBelow thresholds, in px of CONTENT width (viewport minus sidebar;
// 0 before hydration, which hides both tiers, matching the compact first
// pass). They keep a 160px+ Facility column in the My RxRFQs table, with
// 24px page padding and the 1px frame (50px) taken off the content width:
//  - regular tier (720): fixed columns Code 164 + Deadline 128 +
//    Responses 96 + Status 120 = 508 -> Facility = 720 - 50 - 508 = 162.
//  - wide tier (960): adds Items 72 + Published 120 = 192 ->
//    Facility = 960 - 50 - 508 - 192 = 210.
// Whatever the thresholds miss (other tables, odd widths) is caught by the
// horizontal-scroll fallback below, so columns are never clipped.
const HIDE_BELOW_CONTENT_WIDTH = { regular: 720, wide: 960 } as const;

// React Native's prop types lack a few DOM-only props that react-native-web
// 0.21 forwards: onKeyDown (RNW Pressable composes it with its own press
// handling), aria-sort, and position: "sticky". They are passed through
// narrow casts and only exist in this web-only file.
interface WebKeyEvent {
  key: string;
  repeat?: boolean;
  target: unknown;
  currentTarget: unknown;
  preventDefault: () => void;
}
const stickyTop = { position: "sticky", top: 0, zIndex: 1 } as unknown as ViewStyle;
const scrollMarginForStickyHeader = { scrollMarginTop: HEADER_HEIGHT + 4 } as unknown as ViewStyle;

type PressableState = { hovered?: boolean; pressed?: boolean; focused?: boolean };

function cellBoxStyle<T>(column: DataTableColumn<T>): ViewStyle {
  const base: ViewStyle = {
    paddingHorizontal: CELL_PADDING_X,
    justifyContent: "center",
    alignItems:
      column.align === "right" ? "flex-end" : column.align === "center" ? "center" : "flex-start",
    minWidth: 0,
  };
  if (column.width !== undefined) {
    return { ...base, width: column.width, flexGrow: 0, flexShrink: 0 };
  }
  return { ...base, flex: column.flex ?? 1, minWidth: column.minWidth ?? 0 };
}

function isPlainContent(node: React.ReactNode): node is string | number {
  return typeof node === "string" || typeof node === "number";
}

function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowPress,
  sort,
  onSortChange,
  selectedKey = null,
  loading = false,
  emptyState,
  density = "comfortable",
  accessibilityLabel,
}: DataTableProps<T>) {
  const { colors } = useTheme();
  const contentWidth = useContentWidth();
  const rowHeight = ROW_HEIGHT[density];

  const visibleColumns = columns.filter((c) => {
    if (c.hiddenBelow) return contentWidth >= HIDE_BELOW_CONTENT_WIDTH[c.hiddenBelow];
    return true;
  });

  // Roving tabindex: only one row is in the tab order; arrows move focus.
  const rowRefs = useRef<Array<View | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const lastIndex = Math.max(0, rows.length - 1);
  const safeActive = Math.min(activeIndex, lastIndex);
  useEffect(() => {
    if (activeIndex > lastIndex) setActiveIndex(lastIndex);
  }, [activeIndex, lastIndex]);

  const focusRow = useCallback((index: number) => {
    rowRefs.current[index]?.focus();
  }, []);

  const handleRowKeyDown = useCallback(
    (e: WebKeyEvent, index: number, row: T) => {
      // Ignore keys that bubble from interactive content inside a cell.
      if (e.target !== e.currentTarget) return;
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          focusRow(Math.min(index + 1, lastIndex));
          break;
        case "ArrowUp":
          e.preventDefault();
          focusRow(Math.max(index - 1, 0));
          break;
        case "Home":
          e.preventDefault();
          focusRow(0);
          break;
        case "End":
          e.preventDefault();
          focusRow(lastIndex);
          break;
        case " ":
        case "Spacebar":
          // Enter is handled by Pressable itself; Space is not for role="row".
          e.preventDefault();
          if (e.repeat) break;
          onRowPress?.(row);
          break;
        default:
      }
    },
    [focusRow, lastIndex, onRowPress],
  );

  const nextSort = (key: string): DataTableSort | null => {
    if (!sort || sort.key !== key) return { key, direction: "asc" };
    if (sort.direction === "asc") return { key, direction: "desc" };
    return null;
  };

  const renderCellContent = (column: DataTableColumn<T>, row: T) => {
    const content = column.render(row);
    if (isPlainContent(content)) {
      return (
        <Text
          numberOfLines={1}
          style={[
            { ...Typography["body-sm"], color: colors.text },
            column.align === "right" ? { fontVariant: ["tabular-nums"] } : null,
          ]}
        >
          {content}
        </Text>
      );
    }
    return content;
  };

  const innerRadius = Radii.sm - 1;

  // Horizontal-scroll fallback. The frame is measured from a wrapper whose
  // width does not depend on the table's own content. When the visible
  // columns need more room than the wrapper has (fixed widths plus each
  // flexible column's minWidth), the table scrolls sideways instead of
  // overflowing the page. Only then is it wrapped in a ScrollView, because a
  // horizontal scroll container would also stop the sticky header from
  // sticking to the screen's own vertical scroller.
  const [frameWidth, setFrameWidth] = useState(0);
  const minTableWidth =
    visibleColumns.reduce((sum, c) => sum + (c.width ?? c.minWidth ?? 0), 0) + 2; // + frame border
  const needsHorizontalScroll = frameWidth > 0 && frameWidth < minTableWidth;
  const handleFrameLayout = (e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    setFrameWidth((prev) => (prev === next ? prev : next));
  };

  const table = (
    <View
      role="table"
      aria-label={accessibilityLabel}
      aria-busy={loading}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: Radii.sm,
        // No overflow:hidden on purpose: it would make this the sticky
        // header's scroll container instead of the screen's scroller.
      }}
    >
      {/* Header */}
      <View
        role="row"
        style={[
          {
            flexDirection: "row",
            alignItems: "center",
            minHeight: HEADER_HEIGHT,
            backgroundColor: colors.surfaceSunken,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            borderTopLeftRadius: innerRadius,
            borderTopRightRadius: innerRadius,
          },
          stickyTop,
        ]}
      >
        {visibleColumns.map((column) => {
          const sorted = sort?.key === column.key ? sort.direction : null;
          const ariaSort = column.sortable
            ? ({
                "aria-sort":
                  sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none",
              } as object)
            : undefined;
          const justify =
            column.align === "right" ? "flex-end" : column.align === "center" ? "center" : "flex-start";
          const labelNode = (
            <Text
              numberOfLines={1}
              style={{ ...Typography.label, color: colors.textSecondary, ...noSelectStyle }}
            >
              {column.label}
            </Text>
          );
          return (
            <View
              key={column.key}
              role="columnheader"
              {...ariaSort}
              style={[cellBoxStyle(column), { minHeight: HEADER_HEIGHT, alignItems: undefined }]}
            >
              {column.sortable ? (
                <Pressable
                  role="button"
                  accessibilityLabel={`Sort by ${column.label}`}
                  onPress={() => onSortChange?.(nextSort(column.key))}
                >
                  {({ hovered, focused }: PressableState) => (
                    <View
                      style={[
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: justify,
                          minHeight: HEADER_HEIGHT,
                          gap: 4,
                          borderRadius: Radii.xs,
                          opacity: hovered ? 0.8 : 1,
                        },
                        focusRingStyle(focused, colors.focusRing),
                      ]}
                    >
                      {labelNode}
                      <MaterialCommunityIcons
                        name={
                          sorted === "asc"
                            ? "arrow-up"
                            : sorted === "desc"
                              ? "arrow-down"
                              : "unfold-more-horizontal"
                        }
                        size={14}
                        color={sorted ? colors.text : colors.textSecondary}
                        style={{ opacity: sorted ? 1 : 0.6 }}
                      />
                    </View>
                  )}
                </Pressable>
              ) : (
                <View
                  style={{
                    minHeight: HEADER_HEIGHT,
                    justifyContent: "center",
                    alignItems: justify,
                  }}
                >
                  {labelNode}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* Body */}
      {loading ? (
        Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <View
            key={`skeleton-${i}`}
            role="row"
            style={{
              flexDirection: "row",
              alignItems: "center",
              height: rowHeight,
              borderBottomWidth: i === SKELETON_ROWS - 1 ? 0 : 1,
              borderBottomColor: colors.border,
            }}
          >
            {visibleColumns.map((column) => (
              <View key={column.key} role="cell" style={cellBoxStyle(column)}>
                <Skeleton width={column.width ? Math.max(24, column.width - 48) : "70%"} height={12} />
              </View>
            ))}
          </View>
        ))
      ) : rows.length === 0 ? (
        <View style={{ paddingVertical: 24 }}>{emptyState}</View>
      ) : (
        rows.map((row, index) => {
          const isLast = index === rows.length - 1;
          const interactive = !!onRowPress;
          const selected = selectedKey !== null && rowKey(row) === selectedKey;
          const keyHandler = {
            onKeyDown: (e: WebKeyEvent) => handleRowKeyDown(e, index, row),
          } as object;
          return (
            <Pressable
              key={rowKey(row)}
              ref={(el) => {
                rowRefs.current[index] = el;
              }}
              role="row"
              aria-selected={selected || undefined}
              tabIndex={index === safeActive ? 0 : -1}
              style={scrollMarginForStickyHeader}
              disabled={!interactive}
              onPress={() => onRowPress?.(row)}
              onFocus={() => setActiveIndex(index)}
              {...keyHandler}
            >
              {({ hovered, focused }: PressableState) => (
                <View
                  style={[
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      minHeight: rowHeight,
                      backgroundColor: selected
                        ? colors.primaryContainer
                        : hovered && interactive
                          ? colors.surfaceSunken
                          : "transparent",
                      borderBottomWidth: isLast ? 0 : 1,
                      borderBottomColor: colors.border,
                      borderBottomLeftRadius: isLast ? innerRadius : 0,
                      borderBottomRightRadius: isLast ? innerRadius : 0,
                    },
                    focusRingStyle(focused, colors.focusRing),
                  ]}
                >
                  {visibleColumns.map((column) => (
                    <View key={column.key} role="cell" style={cellBoxStyle(column)}>
                      {renderCellContent(column, row)}
                    </View>
                  ))}
                </View>
              )}
            </Pressable>
          );
        })
      )}
    </View>
  );

  return (
    <View onLayout={handleFrameLayout} style={{ alignSelf: "stretch" }}>
      {needsHorizontalScroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ width: minTableWidth }}>{table}</View>
        </ScrollView>
      ) : (
        table
      )}
    </View>
  );
}

export default DataTable;
