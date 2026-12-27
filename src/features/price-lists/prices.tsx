import { useState } from "react";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Button } from "@/shared/ui/button";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Cell, HeadCell, TableBox, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { usePrices, type PriceLine, type PriceList } from "./api";

/** A synced list can have thousands. They come this many at a time. */
const AT_ONCE = 100;

const priceText = (rate: number) => rate.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Fewer can be seen at a glance. */
export const canSearch = ({ count }: PriceList) => count > 8;

/** The products of one price list that fit the search. */
export function Prices({ list, text }: { list: PriceList; text: string }) {
  const { data: lines, error, refetch } = usePrices(list.id);
  // How far they went goes with what they searched for.
  const [more, setMore] = useState({ text, count: AT_ONCE });
  const shown = more.text === text ? more.count : AT_ONCE;
  if (!lines) return error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RowsSkeleton count={8} />;

  const wanted = text.trim().toLowerCase();
  const found = wanted
    ? lines.filter(({ product, genericName, itemCode }) =>
        [product, genericName, itemCode].some((words) => words?.toLowerCase().includes(wanted)),
      )
    : lines;
  const visible = found.slice(0, shown);
  // An uploaded list has no currency of its own. It is used for whatever the buyer asks for.
  const [currency] = [...new Set(lines.map((line) => line.currency ?? "GHS"))];
  const left = found.length - visible.length;

  return (
    <View className="gap-3">
      {!found.length ? (
        <Text tone="faint">{wanted ? `Nothing here is called “${text.trim()}”.` : "This list is empty."}</Text>
      ) : (
        <>
          <OnPhone>
            <Rows lines={visible} />
          </OnPhone>
          <OnLarge>
            <TableBox label={list.title}>
              <TableHead>
                <HeadCell label="Medicine or product" grow={3} />
                <HeadCell label="Unit" grow={2} />
                <HeadCell label={`Price, ${currency ?? "GHS"}`} width={110} isEnd />
              </TableHead>
              {visible.map((line, index) => (
                <TableRow key={line.id} isLast={index === visible.length - 1}>
                  <Cell grow={3}>
                    <Text kind="strong" numberOfLines={2}>
                      {line.product}
                    </Text>
                  </Cell>
                  <Cell grow={2}>{line.unit ?? ""}</Cell>
                  <Cell width={110} isEnd>
                    <Text kind="strong" className="tabular-nums">
                      {priceText(line.rate)}
                    </Text>
                  </Cell>
                </TableRow>
              ))}
            </TableBox>
          </OnLarge>
        </>
      )}
      {left > 0 ? (
        <View className="flex-row justify-center">
          <Button
            kind="outline"
            label={`Show ${Math.min(left, AT_ONCE)} more of ${left.toLocaleString("en")}`}
            onPress={() => setMore({ text, count: shown + AT_ONCE })}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Products with their price at the end, in a card. */
export function Rows({ lines }: { lines: Pick<PriceLine, "product" | "rate" | "unit">[] }) {
  return (
    <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-xl">
      {lines.map(({ product, rate, unit }, index) => (
        <View key={index} className={`flex-row gap-3 py-2.5 ${index ? "border-t border-line" : ""}`}>
          <View className="min-w-0 flex-1">
            <Text kind="strong">{product}</Text>
            {unit ? (
              <Text kind="help" tone="faint">
                {unit}
              </Text>
            ) : null}
          </View>
          <Text kind="strong" className="tabular-nums">
            {priceText(rate)}
          </Text>
        </View>
      ))}
    </View>
  );
}
