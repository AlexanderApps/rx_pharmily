import { Link, type Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatAmount } from "@/shared/utils/format";
import { formatShortDate } from "@/shared/utils/format-date";
import type { RxRfqRecord } from "../api";
import type { QuoteRecord } from "./api";
import { costOf, gapOf, type Comparison } from "./comparison";

const FIRST = 250;
const EACH = 160;

interface CompareTableProps {
  request: RxRfqRecord;
  comparison: Comparison;
  /** "4 past awards", by supplier. */
  aboutOf: (quote: QuoteRecord) => string;
  /** Left out once it can't be awarded any more. */
  onAward?: (quote: QuoteRecord) => Promise<void>;
}

/** Suppliers side by side on a PC. The items stay in view when there are more than fit. */
export function CompareTable({ request, comparison, aboutOf, onAward }: CompareTableProps) {
  const { quotes, rows, lowestFullId } = comparison;
  const best = request.awardedQuoteId ?? lowestFullId;
  const line = (key: string, label: ReactNode, cell: (quote: QuoteRecord) => ReactNode, isLast = false) => (
    <Line key={key} label={label} quotes={quotes} best={best} isLast={isLast} cell={cell} />
  );
  const words = (text: string, isStrong = false) => (
    <Text className={`text-right tabular-nums ${isStrong ? "!text-[16px] font-bold !leading-6" : ""}`}>{text}</Text>
  );
  const amount = (value: number) => words(value ? formatAmount(value) : "None");

  return (
    <View className="overflow-x-auto rounded-xl border border-line bg-surface">
      <View role="table" aria-label="Quotes compared" style={{ minWidth: FIRST + EACH * quotes.length }}>
        <Line
          isHead
          label={
            <Text kind="small" tone="faint" className="font-medium">
              Item
            </Text>
          }
          quotes={quotes}
          best={best}
          cell={(quote) => (
            <View className="items-end gap-0.5">
              <Link href={`/rfqs/quote?id=${quote.id}` as Href} className="rounded-sm text-right hover:underline">
                <Text kind="strong" className="text-right">
                  {quote.vendorName}
                </Text>
              </Link>
              {quote.id === request.awardedQuoteId ? (
                <Tag label="Awarded" tone="green" icon="trophy-outline" />
              ) : quote.id === lowestFullId ? (
                <Tag label="Lowest full quote" tone="blue" icon="star-outline" />
              ) : (
                <Text kind="small" tone="faint" className="text-right">
                  {aboutOf(quote)}
                </Text>
              )}
            </View>
          )}
        />
        {rows.map(({ asked, offers }) =>
          line(
            asked.id,
            <>
              <Text kind="strong">{asked.name}</Text>
              <Text kind="help" tone="faint">
                {asked.quantity} × {asked.unit}
              </Text>
            </>,
            (quote) => {
              const offer = offers.find((one) => one.quote.id === quote.id);
              if (!offer?.item) return <Text tone="faint">Not offered</Text>;
              return (
                <View className="items-end">
                  <View className="flex-row items-center gap-1">
                    {offer.isLowest ? <Icon name="check" size={16} tone="green" /> : null}
                    <Text
                      aria-label={offer.isLowest ? `${formatAmount(offer.item.rate)}, lowest` : undefined}
                      tone={offer.isLowest ? "green" : "text"}
                      className={`tabular-nums ${offer.isLowest ? "font-semibold" : ""}`}
                    >
                      {formatAmount(offer.item.rate)}
                    </Text>
                  </View>
                  {offer.remark ? (
                    <Text kind="small" tone="amber" className="text-right">
                      {offer.remark}
                    </Text>
                  ) : null}
                </View>
              );
            },
          ),
        )}
        {line("delivery", "Delivery cost", (quote) => amount(costOf(quote, "delivery")))}
        {quotes.some((quote) => costOf(quote, "other"))
          ? line("other", "Other costs", (quote) => amount(costOf(quote, "other")))
          : null}
        {line("total", <Text kind="strong">Total, {request.currency}</Text>, (quote) => words(formatAmount(quote.total), true))}
        {line("delivers", "Delivers", (quote) => words(formatShortDate(quote.deliveryDate)))}
        {line("payment", "Payment", (quote) => words(quote.payment || "Not given"))}
        {line("valid", "Valid until", (quote) => words(formatShortDate(quote.validUntil)))}
        {line("offered", "Items offered", (quote) => words(gapOf(quote, request.items) ?? "All"), !onAward)}
        {onAward
          ? line(
              "award",
              null,
              (quote) => (
                <Button
                  kind={quote.id === best ? "main" : "outline"}
                  label="Award"
                  busyLabel="Awarding"
                  onPress={() => onAward(quote)}
                />
              ),
              true,
            )
          : null}
      </View>
    </View>
  );
}

interface LineProps {
  label: ReactNode;
  quotes: QuoteRecord[];
  best: string | null;
  cell: (quote: QuoteRecord) => ReactNode;
  isHead?: boolean;
  isLast?: boolean;
}

function Line({ label, quotes, best, cell, isHead = false, isLast = false }: LineProps) {
  const border = isLast ? "" : "border-b border-line";
  const back = isHead ? "bg-page" : "bg-surface";
  return (
    <View role="row" className="flex-row">
      <View
        role={isHead ? "columnheader" : "rowheader"}
        style={{ width: FIRST }}
        className={`shrink-0 justify-center px-[18px] py-2.5 web:sticky web:left-0 web:z-10 ${back} ${border}`}
      >
        {typeof label === "string" ? <Text>{label}</Text> : label}
      </View>
      {quotes.map((quote) => (
        <View
          key={quote.id}
          role={isHead ? "columnheader" : "cell"}
          style={{ minWidth: EACH }}
          className={`flex-1 items-end justify-center px-[18px] py-2.5 ${quote.id === best && !isHead ? "bg-tint" : back} ${border}`}
        >
          {cell(quote)}
        </View>
      ))}
    </View>
  );
}
