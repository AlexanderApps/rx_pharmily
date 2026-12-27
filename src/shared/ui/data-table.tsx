import type { Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useLayout } from "@/shared/layout/use-layout";
import { sortRows, type Sort, type SortValue } from "@/shared/utils/sort-rows";
import { TickBox } from "./checkbox";
import { Icon } from "./icon";
import { MenuButton, type MenuItem } from "./menu-button";
import { Cell, HeadCell, TableBox, TableHead, type CellSize } from "./table";
import { Tappable } from "./tappable";
import { Text } from "./text";

export interface Column<T> extends CellSize {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  /** Makes the heading sort by this. */
  sortBy?: (row: T) => SortValue;
}

interface DataTableProps<T> {
  /** What the table holds: "My requests". */
  label: string;
  rows: T[];
  keyOf: (row: T) => string;
  /** The record in a word or two, for screen readers: "RFQ-0241". */
  nameOf: (row: T) => string;
  columns: Column<T>[];
  /** The same row on a phone, where tables turn into cards. */
  card: (row: T) => ReactNode;
  /** Nothing for a row that can't be opened. */
  hrefOf?: (row: T) => Href | undefined;
  menuOf?: (row: T) => MenuItem[];
  /** The one that is open beside the table. */
  openKey?: string;
  /** Ticking rows, for doing one thing to several. Large screens only. */
  selected?: string[];
  onSelect?: (keys: string[]) => void;
  selectedActions?: ReactNode;
  /**
   * When the list isn't fully loaded, sorting has to happen in the database: pass these
   * and reload. Left out, the table sorts the rows it has.
   */
  sort?: Sort | null;
  onSort?: (sort: Sort) => void;
}

const sizeOf = ({ grow, width, isEnd }: CellSize): CellSize => ({ grow, width, isEnd });

const TICK = { width: 20 };
const MENU = { width: 32, isEnd: true };

export function DataTable<T>(props: DataTableProps<T>) {
  const layout = useLayout();
  if (layout === "phone") {
    return (
      <View className="gap-2.5">
        {props.rows.map((row) => (
          <View key={props.keyOf(row)}>{props.card(row)}</View>
        ))}
      </View>
    );
  }
  return <Table {...props} />;
}

function Table<T>({
  label,
  rows,
  keyOf,
  nameOf,
  columns,
  hrefOf,
  menuOf,
  openKey,
  selected = [],
  onSelect,
  selectedActions,
  sort,
  onSort,
}: DataTableProps<T>) {
  const [ownSort, setOwnSort] = useState<Sort | null>(null);
  const shownSort = onSort ? sort : ownSort;
  const sortColumn = onSort ? undefined : columns.find((column) => column.key === ownSort?.key);
  const shown = sortColumn?.sortBy && ownSort ? sortRows(rows, sortColumn.sortBy, ownSort.isDown) : rows;

  // Only what is on the page counts, or "3 selected" could mean rows nobody can see.
  const keys = rows.map(keyOf);
  const ticked = keys.filter((key) => selected.includes(key));
  const isAll = ticked.length > 0 && ticked.length === keys.length;
  const toggle = (key: string) =>
    onSelect?.(ticked.includes(key) ? ticked.filter((other) => other !== key) : [...ticked, key]);
  const changeSort = (key: string) => {
    const next = { key, isDown: shownSort?.key === key ? !shownSort.isDown : false };
    if (onSort) onSort(next);
    else setOwnSort(next);
  };

  return (
    <TableBox label={label}>
      <TableHead>
        {onSelect ? (
          <HeadCell {...TICK}>
            <TickBox
              label={isAll ? "Untick all" : "Tick all"}
              isChecked={isAll ? true : ticked.length ? "mixed" : false}
              onChange={() => onSelect(isAll ? [] : keys)}
            />
          </HeadCell>
        ) : null}
        {columns.map((column) =>
          column.sortBy ? (
            <SortCell
              key={column.key}
              column={column}
              isDown={shownSort?.key === column.key ? shownSort.isDown : null}
              onPress={() => changeSort(column.key)}
            />
          ) : (
            <HeadCell key={column.key} label={column.label} {...sizeOf(column)} />
          ),
        )}
        {menuOf ? <HeadCell label="" {...MENU} /> : null}
      </TableHead>
      {shown.map((row, index) => {
        const key = keyOf(row);
        const isTicked = ticked.includes(key) || key === openKey;
        const isLast = index === shown.length - 1 && !ticked.length;
        const box = `flex-row items-center gap-3 px-4 min-h-[56px] py-2 ${isTicked ? "bg-tint" : ""} ${isLast ? "rounded-b-xl" : "border-b border-line"}`;
        return (
          <View key={key} role="row" aria-label={nameOf(row)} className={box}>
            {/* The whole row opens the record. The tick box and the menu lie above it. */}
            {hrefOf?.(row) ? (
              <Tappable
                href={hrefOf(row)}
                label={`Open ${nameOf(row)}`}
                className={`absolute inset-0 ${isLast ? "rounded-b-xl" : ""}`}
                tapClassName={isTicked ? "hover:bg-tintHover" : "hover:bg-sunken active:bg-press"}
              >
                {null}
              </Tappable>
            ) : null}
            {onSelect ? (
              <Cell {...TICK}>
                <TickBox label={`Tick ${nameOf(row)}`} isChecked={ticked.includes(key)} onChange={() => toggle(key)} />
              </Cell>
            ) : null}
            {columns.map((column) => (
              // Lets a press through to the row. So a cell only shows things; what can be done goes in the menu.
              <Cell key={column.key} isShowOnly {...sizeOf(column)}>
                {column.render(row)}
              </Cell>
            ))}
            {menuOf ? (
              <Cell {...MENU}>
                <MenuButton label={nameOf(row)} items={menuOf(row)} />
              </Cell>
            ) : null}
          </View>
        );
      })}
      {ticked.length ? (
        <View className="min-h-[52px] flex-row items-center gap-2 rounded-b-xl bg-surface py-2 pl-4 pr-2.5">
          <Text kind="strong" aria-live="polite" className="mr-auto">
            {ticked.length} selected
          </Text>
          {selectedActions}
        </View>
      ) : null}
    </TableBox>
  );
}

interface SortCellProps<T> {
  column: Column<T>;
  /** null when the table is sorted by something else. */
  isDown: boolean | null;
  onPress: () => void;
}

function SortCell<T>({ column, isDown, onPress }: SortCellProps<T>) {
  const isOn = isDown !== null;
  return (
    <HeadCell {...sizeOf(column)} sorted={isOn ? (isDown ? "descending" : "ascending") : "none"}>
      <Pressable
        role="button"
        aria-label={`Sort by ${column.label}`}
        onPress={onPress}
        className="-mx-1.5 flex-row items-center gap-0.5 rounded-md px-1.5 py-0.5 hover:bg-press"
      >
        <Text kind="small" tone={isOn ? "text" : "faint"} className={isOn ? "font-semibold" : "font-medium"}>
          {column.label}
        </Text>
        <Icon
          name={isOn ? (isDown ? "arrow-down" : "arrow-up") : "unfold-more-horizontal"}
          size={14}
          tone={isOn ? "text" : "faint"}
        />
      </Pressable>
    </HeadCell>
  );
}

/** Two lines in one cell: the name, and the code under it. */
export function TwoLines({ title, note }: { title: string; note: string }) {
  return (
    <View className="max-w-full">
      <Text kind="strong" numberOfLines={1}>
        {title}
      </Text>
      <Text kind="help" tone="faint" numberOfLines={1} className="tabular-nums">
        {note}
      </Text>
    </View>
  );
}
