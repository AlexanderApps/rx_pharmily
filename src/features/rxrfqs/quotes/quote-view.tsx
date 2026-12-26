import type { ReactNode } from "react";
import { View } from "react-native";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { Cell, HeadCell, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { Verified } from "@/shared/ui/verified";
import { formatAmount, formatCurrency } from "@/shared/utils/format";
import { formatDate, formatDateTime } from "@/shared/utils/format-date";
import type { RxRfqItemLine } from "../api";
import type { QuotedItem, QuoteRecord } from "./api";

/** One line of the quote: what they asked for and what this supplier offers for it. */
interface QuoteLine {
  key: string;
  medicine: string;
  asked: RxRfqItemLine | null;
  item: QuotedItem | null;
}

/** In the order they were asked for. Without the request, only what was offered is known. */
export function linesOf(quote: QuoteRecord, asked: RxRfqItemLine[] | null): QuoteLine[] {
  if (!asked) return quote.items.map((item) => ({ key: item.id, medicine: item.medicine, asked: null, item }));
  return asked.map((one) => ({
    key: one.id,
    medicine: one.name,
    asked: one,
    item: quote.items.find((item) => item.requestItemId === one.id) ?? null,
  }));
}

const count = (n: number, of?: number) => `${n}${of ? ` of ${of}` : ""} ${(of ?? n) === 1 ? "item" : "items"} offered`;

const CARD = "rounded-2xl border border-line bg-card web:md:rounded-xl web:md:bg-surface";

const COLUMNS = {
  asked: { grow: 1 },
  offered: { grow: 1 },
  quantity: { width: 72, isEnd: true },
  price: { width: 84, isEnd: true },
  total: { width: 96, isEnd: true },
};

/** Alternatives and notes, in one line under the offer. */
const remarks = ({ item, asked }: QuoteLine) =>
  [
    item?.isAlternative ? "Alternative" : null,
    item && asked && item.quantity < asked.quantity ? `${item.quantity} of the ${asked.quantity} asked for` : null,
    item?.note,
  ]
    .filter(Boolean)
    .join(". ");

export function QuoteItems({ quote, asked }: { quote: QuoteRecord; asked: RxRfqItemLine[] | null }) {
  const lines = linesOf(quote, asked);
  return (
    <>
      <View className={`${CARD} hidden overflow-clip web:md:flex`}>
        <Text kind="strong" role="heading" aria-level={2} className="px-[18px] py-2.5">
          {count(quote.itemCount, asked?.length)}
        </Text>
        <View role="table" aria-label="Items">
          <TableHead isInCard>
            <HeadCell label="Asked for" {...COLUMNS.asked} />
            <HeadCell label="Offered" {...COLUMNS.offered} />
            <HeadCell label="Quantity" {...COLUMNS.quantity} />
            <HeadCell label="Unit price" {...COLUMNS.price} />
            <HeadCell label={`Total, ${quote.currency}`} {...COLUMNS.total} />
          </TableHead>
          {lines.map((line, index) => (
            <TableRow key={line.key} isLast={index === lines.length - 1}>
              <Cell {...COLUMNS.asked}>
                <Text kind="strong">{line.medicine}</Text>
                {line.asked ? (
                  <Text kind="help" tone="faint">
                    {line.asked.quantity} × {line.asked.unit}
                  </Text>
                ) : null}
              </Cell>
              <Cell {...COLUMNS.offered}>
                <Text tone={line.item ? "text" : "faint"}>{line.item ? (line.item.offer ?? line.medicine) : "Not offered"}</Text>
                {remarks(line) ? (
                  <Text kind="help" tone="amber">
                    {remarks(line)}
                  </Text>
                ) : null}
              </Cell>
              <Cell {...COLUMNS.quantity}>{line.item ? String(line.item.quantity) : null}</Cell>
              <Cell {...COLUMNS.price}>{line.item ? formatAmount(line.item.rate) : null}</Cell>
              <Cell {...COLUMNS.total}>
                {line.item ? <Text className="font-semibold tabular-nums">{formatAmount(line.item.amount)}</Text> : null}
              </Cell>
            </TableRow>
          ))}
        </View>
      </View>

      <View className="gap-2 web:md:hidden">
        <Text kind="label" tone="quiet" role="heading" aria-level={2} className="font-semibold">
          {count(quote.itemCount, asked?.length)}
        </Text>
        <View className={`${CARD} px-3.5`}>
          {lines.map((line, index) => (
            <View key={line.key} className={`flex-row items-center gap-3 py-2.5 ${index ? "border-t border-line" : ""}`}>
              <View className="min-w-0 flex-1">
                <Text kind="strong" tone={line.item ? "text" : "quiet"}>
                  {line.medicine}
                </Text>
                <Text kind="help" tone="faint">
                  {line.item ? `${line.item.quantity} × ${formatCurrency(line.item.rate, quote.currency)}` : "Not offered"}
                </Text>
                {line.item?.offer && line.item.offer !== line.medicine ? (
                  <Text kind="help" tone="quiet">
                    {line.item.offer}
                  </Text>
                ) : null}
                {remarks(line) ? (
                  <Text kind="help" tone="amber">
                    {remarks(line)}
                  </Text>
                ) : null}
              </View>
              {line.item ? <Text className="font-semibold tabular-nums">{formatAmount(line.item.amount)}</Text> : null}
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2 web:md:gap-1 web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface web:md:px-[18px] web:md:py-3.5">
      <Text kind="strong" role="heading" aria-level={2}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function QuoteTotal({ quote }: { quote: QuoteRecord }) {
  return (
    <Block title="Total">
      <DetailRows
        details={[
          { label: `${quote.itemCount} ${quote.itemCount === 1 ? "item" : "items"}`, value: formatAmount(quote.itemsTotal) },
          ...quote.costs.map(
            (cost): Detail => ({ label: cost.isRequired ? cost.label : `${cost.label}, optional`, value: formatAmount(cost.amount) }),
          ),
        ]}
      />
      <View className="flex-row items-baseline gap-3 px-3.5 pt-1 web:md:px-0">
        <Text kind="strong" className="mr-auto">
          Total, {quote.currency}
        </Text>
        <Text className="!text-[20px] font-bold !leading-7 tabular-nums">{formatAmount(quote.total)}</Text>
      </View>
    </Block>
  );
}

export function QuoteTerms({ quote }: { quote: QuoteRecord }) {
  return (
    <Block title="Terms">
      <DetailRows
        details={[
          { icon: "truck-outline", label: "Delivers", value: formatDate(quote.deliveryDate) },
          { icon: "calendar-blank-outline", label: "Valid until", value: formatDate(quote.validUntil) },
          { icon: "cash", label: "Payment", value: quote.payment },
          { icon: "swap-horizontal", label: "Delivery terms", value: quote.incoterms },
          { icon: "send-outline", label: "Sent", value: quote.submittedAt ? formatDateTime(quote.submittedAt) : null },
        ]}
      />
    </Block>
  );
}

export function QuoteNote({ quote, isOwn }: { quote: QuoteRecord; isOwn: boolean }) {
  if (!quote.note) return null;
  return (
    <Block title={isOwn ? "Your note" : "Note from the supplier"}>
      <Text tone="quiet" selectable>
        {quote.note}
      </Text>
    </Block>
  );
}

export function QuoteSupplier({ quote }: { quote: QuoteRecord }) {
  return (
    <Block title={quote.vendorName}>
      {quote.vendorLocation ? <Text tone="faint">{quote.vendorLocation}</Text> : null}
      {quote.isVerified ? <Verified /> : <Text tone="amber">Not verified</Text>}
    </Block>
  );
}

/** What it comes to and where it stands, first on a phone. */
export function QuoteHead({ quote, tag }: { quote: QuoteRecord; tag: ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      <Text className="!text-[24px] font-bold !leading-[30px] tabular-nums">{formatCurrency(quote.total, quote.currency)}</Text>
      {tag}
    </View>
  );
}
