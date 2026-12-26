import type { Href } from "expo-router";
import { View } from "react-native";
import { Card } from "@/shared/ui/card";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { ListRow } from "@/shared/ui/list-row";
import { StateView } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatCurrency } from "@/shared/utils/format";
import { formatShortDate } from "@/shared/utils/format-date";
import type { RxRfqRecord } from "./api";
import type { QuoteRecord } from "./quotes/api";
import { compareQuotes } from "./quotes/comparison";

const quoteHref = (quote: QuoteRecord) => `/rfqs/quote?id=${quote.id}` as Href;

/** What suppliers offered, for the people who asked. Lowest first. */
export function QuotesReceived({ request, quotes }: { request: RxRfqRecord; quotes: QuoteRecord[] }) {
  const asked = request.items.length;
  const { lowestFullId } = compareQuotes(request.items, quotes);
  const tagOf = (quote: QuoteRecord) =>
    quote.id === request.awardedQuoteId ? (
      <Tag label="Awarded" tone="green" icon="trophy-outline" />
    ) : quote.id === lowestFullId ? (
      <Tag label="Lowest full quote" tone="blue" icon="star-outline" />
    ) : null;

  const columns: Column<QuoteRecord>[] = [
    {
      key: "vendor",
      label: "Supplier",
      grow: 3,
      sortBy: (quote) => quote.vendorName,
      render: (quote) => (
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text className="font-semibold">{quote.vendorName}</Text>
          {tagOf(quote)}
        </View>
      ),
    },
    { key: "items", label: "Items", width: 72, isEnd: true, sortBy: (quote) => quote.itemCount, render: (quote) => `${quote.itemCount} of ${asked}` },
    { key: "delivery", label: "Delivery", width: 96, isEnd: true, sortBy: (quote) => quote.deliveryDate, render: (quote) => formatShortDate(quote.deliveryDate) },
    {
      key: "total",
      label: "Total",
      width: 124,
      isEnd: true,
      sortBy: (quote) => quote.total,
      render: (quote) => <Text className="font-semibold tabular-nums">{formatCurrency(quote.total, quote.currency)}</Text>,
    },
  ];

  return (
    <View className="gap-2.5">
      <Text kind="strong" role="heading" aria-level={3}>
        Quotes ({quotes.length})
      </Text>
      {quotes.length ? (
        <DataTable
          label="Quotes"
          rows={quotes}
          columns={columns}
          keyOf={(quote) => quote.id}
          nameOf={(quote) => `quote from ${quote.vendorName}`}
          hrefOf={quoteHref}
          card={(quote) => (
            <ListRow
              top={`${quote.itemCount} of ${asked} items · delivery ${formatShortDate(quote.deliveryDate)}`}
              title={quote.vendorName}
              note={`Valid until ${formatShortDate(quote.validUntil)}`}
              strong={formatCurrency(quote.total, quote.currency)}
              tag={tagOf(quote)}
              href={quoteHref(quote)}
            />
          )}
        />
      ) : (
        <Card>
          <StateView
            icon="email-outline"
            title="No quotes yet"
            text={
              request.status === "published"
                ? "You get a notification when one arrives."
                : "Nobody sent one before it closed."
            }
          />
        </Card>
      )}
    </View>
  );
}
