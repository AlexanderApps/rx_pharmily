import { ScrollView, View } from "react-native";
import type { PriceList } from "@/features/price-lists/api";
import { Card } from "@/shared/ui/card";
import { Cell, HeadCell, TableBox, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { formatAmount, formatCurrency } from "@/shared/utils/format";
import type { PriceRow } from "./compare";

interface PriceRowsProps {
  rows: PriceRow[];
  lists: Pick<PriceList, "id" | "title">[];
}

// Three lists fit beside each other on a tablet.
const PRICE = 100;
const NAME = 176;
const UNIT = 96;

function Price({ row, listId, hasCurrency = row.currency !== "GHS" }: { row: PriceRow; listId: string; hasCurrency?: boolean }) {
  const price = row.prices[listId];
  if (price === undefined) return <Text tone="faint">–</Text>;
  const isLowest = price === row.lowest;
  return (
    <Text
      kind="strong"
      tone={isLowest ? "green" : "text"}
      aria-label={isLowest ? `${formatCurrency(price, row.currency)}, the lowest` : undefined}
      className="tabular-nums"
    >
      {hasCurrency ? formatCurrency(price, row.currency) : formatAmount(price)}
    </Text>
  );
}

/** A column for each price list. With many of them, the table scrolls sideways. */
export function PriceTable({ rows, lists }: PriceRowsProps) {
  const least = NAME + UNIT + lists.length * PRICE + (lists.length + 1) * 12 + 34;
  return (
    <ScrollView horizontal contentContainerStyle={{ width: "100%", minWidth: least }} className="flex-grow-0">
      <View className="min-w-0 flex-1">
        <TableBox label="Prices">
          <TableHead>
            <HeadCell label="Medicine" grow={3} />
            <HeadCell label="Unit" width={UNIT} />
            {lists.map((list) => (
              <HeadCell key={list.id} label={list.title} width={PRICE} isEnd />
            ))}
          </TableHead>
          {rows.map((row, index) => (
            <TableRow key={row.key} isLast={index === rows.length - 1}>
              <Cell grow={3}>
                <Text kind="strong" numberOfLines={2}>
                  {row.product}
                </Text>
              </Cell>
              <Cell width={UNIT}>{row.unit}</Cell>
              {lists.map((list) => (
                <Cell key={list.id} width={PRICE} isEnd>
                  <Price row={row} listId={list.id} />
                </Cell>
              ))}
            </TableRow>
          ))}
        </TableBox>
      </View>
    </ScrollView>
  );
}

/** A card for each medicine, with a line for each list that has it. */
export function PriceCards({ rows, lists }: PriceRowsProps) {
  return (
    <View className="gap-2.5">
      {rows.map((row) => (
        <Card key={row.key} className="px-3.5 pb-1 pt-3">
          <Text kind="bare" className="text-[16px] font-semibold leading-[22px]">
            {row.product}
          </Text>
          {row.unit ? <Text tone="faint">{row.unit}</Text> : null}
          <View className="pt-1">
            {lists
              .filter((list) => row.prices[list.id] !== undefined)
              .map((list) => (
                <View key={list.id} className="min-h-[38px] flex-row items-center gap-3 border-t border-line">
                  <Text tone="quiet" numberOfLines={1} className="min-w-0 flex-1">
                    {list.title}
                  </Text>
                  <Price row={row} listId={list.id} hasCurrency />
                </View>
              ))}
          </View>
        </Card>
      ))}
    </View>
  );
}
