import type { Href } from "expo-router";
import { router } from "expo-router";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Facts } from "@/shared/ui/fact";
import { Icon } from "@/shared/ui/icon";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatAmount, formatCurrency } from "@/shared/utils/format";
import { formatShortDate } from "@/shared/utils/format-date";
import type { RxRfqRecord } from "../api";
import type { QuoteRecord } from "./api";
import { gapOf, type Comparison, type ItemRow } from "./comparison";

interface SupplierCardsProps {
  request: RxRfqRecord;
  comparison: Comparison;
  onAward?: (quote: QuoteRecord) => Promise<void>;
}

const hrefOf = (quote: QuoteRecord) => `/rfqs/quote?id=${quote.id}` as Href;

/** Each supplier's quote on a phone. The best one carries the buttons, the others open. */
export function SupplierCards({ request, comparison, onAward }: SupplierCardsProps) {
  const { quotes, lowestFullId } = comparison;
  const best = request.awardedQuoteId ?? lowestFullId;
  return (
    <View className="gap-3">
      {quotes.map((quote) => {
        const isBest = quote.id === best;
        const gap = gapOf(quote, request.items);
        const others = quote.items.filter((item) => item.isAlternative).length;
        const body = (
          <View className="gap-1">
            <View className="flex-row items-start gap-2">
              <Text kind="strong" className="mr-auto min-w-0 shrink !text-[16px]">
                {quote.vendorName}
              </Text>
              {quote.id === request.awardedQuoteId ? (
                <Tag label="Awarded" tone="green" icon="trophy-outline" />
              ) : quote.id === lowestFullId ? (
                <Tag label="Lowest full quote" tone="blue" icon="star-outline" />
              ) : gap ? (
                <Tag label={gap} tone="amber" icon="alert-circle-outline" />
              ) : null}
            </View>
            <Text className="!text-[22px] font-bold !leading-7 tabular-nums">{formatCurrency(quote.total, quote.currency)}</Text>
            <Facts
              facts={[
                { icon: "truck-outline", label: formatShortDate(quote.deliveryDate) },
                { icon: "cash", label: quote.payment || "Payment not given" },
                ...(others ? [{ icon: "swap-horizontal", label: `${others} ${others === 1 ? "alternative" : "alternatives"}` } as const] : []),
              ]}
            />
          </View>
        );
        return isBest ? (
          <Card key={quote.id} isSelected>
            <View className="gap-3">
              {body}
              <View className="flex-row gap-2.5">
                <Button kind="outline" isWide label="See prices" onPress={() => router.push(hrefOf(quote))} />
                {onAward ? <Button isWide label="Award" busyLabel="Awarding" onPress={() => onAward(quote)} /> : null}
              </View>
            </View>
          </Card>
        ) : (
          <Card key={quote.id} href={hrefOf(quote)} label={`Quote from ${quote.vendorName}`}>
            {body}
          </Card>
        );
      })}
    </View>
  );
}

/** Each item with every supplier's price, lowest first. */
export function ItemCards({ rows }: { rows: ItemRow[] }) {
  return (
    <View className="gap-3">
      {rows.map(({ asked, offers }) => {
        const offered = offers.filter((offer) => offer.item).sort((a, b) => (a.item?.rate ?? 0) - (b.item?.rate ?? 0));
        const missing = offers.filter((offer) => !offer.item).map((offer) => offer.quote.vendorName);
        return (
          <Card key={asked.id}>
            <Text kind="strong">{asked.name}</Text>
            <Text kind="help" tone="faint">
              {asked.quantity} × {asked.unit}
            </Text>
            <View className="pt-1.5">
              {offered.map(({ quote, item, remark, isLowest }) => (
                <View key={quote.id} className="min-h-10 flex-row items-center gap-3 border-t border-line py-1.5">
                  <View className="min-w-0 flex-1">
                    <Text tone="quiet" numberOfLines={1}>
                      {quote.vendorName}
                    </Text>
                    {remark ? (
                      <Text kind="help" tone="amber">
                        {remark}
                      </Text>
                    ) : null}
                  </View>
                  {isLowest ? <Icon name="check" size={18} tone="green" /> : null}
                  <Text
                    aria-label={isLowest ? `${formatAmount(item?.rate ?? 0)}, lowest` : undefined}
                    tone={isLowest ? "green" : "text"}
                    className="font-semibold tabular-nums"
                  >
                    {formatAmount(item?.rate ?? 0)}
                  </Text>
                </View>
              ))}
              {missing.length ? (
                <Text kind="help" tone="faint" className="border-t border-line pt-2">
                  {offered.length ? `Not offered by ${missing.join(", ")}` : "Nobody offers this"}
                </Text>
              ) : null}
            </View>
          </Card>
        );
      })}
    </View>
  );
}
