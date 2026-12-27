import { useState } from "react";
import { View } from "react-native";
import { FormPage } from "@/shared/layout/form-page";
import { Banner } from "@/shared/ui/banner";
import { CellInput } from "@/shared/ui/cell-input";
import { IconButton } from "@/shared/ui/icon-button";
import type { Option } from "@/shared/ui/options";
import { SuggestCell } from "@/shared/ui/suggest-cell";
import { Cell, HeadCell, TableHead } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatAmount } from "@/shared/utils/format";
import type { RxRfqItemLine } from "../api";
import { toQuantity } from "@/shared/utils/quantity";
import type { PriceSuggestion } from "../utils/suggest-price-lines";
import { CostsCard } from "./costs-card";
import { LineDetails } from "./line-details";
import { needsName, pick, stateOf, totalOf, typePrice, type QuoteLine } from "./quote-draft";
import { quotePage } from "./quote-page";
import { TermsFields } from "./terms-fields";
import type { QuoteForm } from "./use-quote";
import { asSuggestion, describeLine, searchLines, type Suggestions } from "./use-suggestions";

const COLUMNS = {
  asked: { grow: 1.15 },
  offer: { grow: 1 },
  quantity: { width: 72 },
  price: { width: 92 },
  total: { width: 88 },
  buttons: { width: 76 },
};

/** Sending a quote on a PC: every item at once, with the costs and terms beside it. */
export function QuoteTable({ form }: { form: QuoteForm }) {
  const { request, draft, totals, suggestions, errors } = form;
  // The rows that were left when the tab was opened. A row must not leave while it is typed in.
  const [leftIds, setLeftIds] = useState<string[] | null>(null);
  const [detailsOf, setDetailsOf] = useState<string | null>(null);
  const items = leftIds ? request.items.filter((item) => leftIds.includes(item.id)) : request.items;
  const problem = errors.items ?? errors.alternative;
  const open = request.items.find((item) => item.id === detailsOf);
  const openLine = draft.lines.find((line) => line.itemId === detailsOf);

  return (
    <FormPage
      page={quotePage(form)}
      aside={
        <>
          <TimeLeftBanner deadline={request.deadline} />
          <CostsCard form={form} />
          <TermsFields form={form} />
        </>
      }
    >
      {suggestions.hasFailed ? (
        <Banner tone="amber" icon="alert-circle-outline" title="Your price list didn't load." text="You can still type the prices." />
      ) : null}
      <View className="overflow-clip rounded-xl border border-line bg-surface">
        <View className="flex-row items-center gap-3 py-2 pl-[18px] pr-3">
          <View className="mr-auto min-w-0 shrink">
            <Text kind="strong" role="heading" aria-level={2}>
              {count(request.items.length)} for {request.facilityName}
            </Text>
            <Text kind="help" tone={problem ? "red" : "faint"} role={problem ? "alert" : undefined}>
              {problem ?? describe(form)}
            </Text>
          </View>
          <ViewTabs
            label="Show"
            value={leftIds ? "left" : "all"}
            onChange={(view) =>
              setLeftIds(
                view === "left" ? draft.lines.filter((line) => stateOf(line) === "left").map((line) => line.itemId) : null,
              )
            }
            views={[
              { value: "all", label: `All ${request.items.length}` },
              { value: "left", label: `Left ${totals.left}` },
            ]}
          />
        </View>
        <View role="table" aria-label="Items">
          <TableHead isInCard>
            <HeadCell label="Asked for" {...COLUMNS.asked} />
            <HeadCell label="You offer" {...COLUMNS.offer} />
            <HeadCell label="Quantity" isEnd {...COLUMNS.quantity} />
            <HeadCell label="Unit price" isEnd {...COLUMNS.price} />
            <HeadCell label={`Total, ${request.currency}`} isEnd {...COLUMNS.total} />
            <HeadCell {...COLUMNS.buttons} />
          </TableHead>
          {items.map((item, row) => {
            const line = draft.lines.find((one) => one.itemId === item.id);
            return line ? (
              <Row
                key={item.id}
                row={row}
                isLast={row === items.length - 1}
                item={item}
                line={line}
                suggestions={suggestions}
                onChange={(how) => form.changeLine(item.id, how)}
                onDetails={() => setDetailsOf(item.id)}
              />
            ) : null;
          })}
          {items.length ? null : (
            <Text tone="faint" className="px-[18px] py-4">
              Nothing left to price.
            </Text>
          )}
        </View>
      </View>
      {open && openLine ? (
        <LineDetails
          key={open.id}
          item={open}
          line={openLine}
          onSave={(values) => form.changeLine(open.id, (line) => ({ ...line, ...values }))}
          onClose={() => setDetailsOf(null)}
        />
      ) : null}
    </FormPage>
  );
}

const count = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

function describe({ draft, totals, suggestions }: QuoteForm): string {
  const filled = draft.lines.filter((line) => line.isAuto && stateOf(line) === "priced").length;
  if (!suggestions.isReady && draft.facilityId && !suggestions.hasFailed) return "Looking in your price list";
  return [
    filled ? `${filled} filled in from your price list` : null,
    totals.left ? `${totals.left} left to price or skip` : "all priced or skipped",
  ]
    .filter(Boolean)
    .join(", ");
}

interface RowProps {
  row: number;
  isLast: boolean;
  item: RxRfqItemLine;
  line: QuoteLine;
  suggestions: Suggestions;
  onChange: (how: (line: QuoteLine) => QuoteLine) => void;
  onDetails: () => void;
}

function Row({ row, isLast, item, line, suggestions, onChange, onDetails }: RowProps) {
  const state = stateOf(line);
  const set = (values: Partial<QuoteLine>) => onChange((before) => ({ ...before, ...values, isAuto: false }));
  const remarks = [line.isAlternative ? "Alternative" : null, line.picked?.unitNote, line.note].filter(Boolean);
  const asked = [`${item.quantity} × ${item.unit}`, item.allowsAlternatives ? null : "no alternatives", item.comment];

  return (
    <View role="row" className={`min-h-[52px] flex-row items-center gap-3 px-[18px] py-1.5 ${isLast ? "" : "border-b border-line"}`}>
      <Cell {...COLUMNS.asked}>
        <Text kind="strong" tone={state === "skipped" ? "faint" : "text"} numberOfLines={2}>
          {item.name}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={2}>
          {asked.filter(Boolean).join(", ")}
        </Text>
      </Cell>
      {state === "skipped" ? (
        <>
          <Cell {...COLUMNS.offer}>
            <Text tone="faint">Not offered</Text>
          </Cell>
          <Cell {...COLUMNS.quantity} />
          <Cell {...COLUMNS.price} />
          <Cell {...COLUMNS.total} />
          <Cell {...COLUMNS.buttons} isEnd>
            <IconButton icon="undo-variant" label={`Offer ${item.name} after all`} onPress={() => set({ isSkipped: false })} />
          </Cell>
        </>
      ) : (
        <>
          <Cell {...COLUMNS.offer}>
            <OfferCell row={row} item={item} line={line} suggestions={suggestions} onChange={onChange} />
            {remarks.length ? (
              <Text kind="help" tone="amber" numberOfLines={2} className="pt-0.5">
                {remarks.join(", ")}
              </Text>
            ) : null}
          </Cell>
          <Cell {...COLUMNS.quantity}>
            <CellInput
              label={`Quantity of ${item.name}`}
              value={line.quantity ? String(line.quantity) : ""}
              onChange={(text) => set({ quantity: toQuantity(text) })}
              row={row}
              column="quantity"
              placeholder="0"
              isNumber
            />
          </Cell>
          <Cell {...COLUMNS.price}>
            <CellInput
              label={`Unit price of ${item.name}`}
              value={line.price}
              onChange={(price) => onChange((before) => typePrice(before, price))}
              row={row}
              column="price"
              placeholder="0.00"
              isNumber
              hasError={!!line.price && state === "left"}
            />
          </Cell>
          <Cell {...COLUMNS.total} isEnd>
            <Text tone={state === "priced" ? "text" : "faint"} className={`tabular-nums ${state === "priced" ? "font-semibold" : ""}`}>
              {state === "priced" ? formatAmount(totalOf(line)) : "Not priced"}
            </Text>
          </Cell>
          <Cell {...COLUMNS.buttons}>
            <View className="flex-row">
              <IconButton
                icon={line.note ? "comment-text-outline" : "comment-plus-outline"}
                label={line.note ? `Note: ${line.note}` : `Add a note to ${item.name}`}
                isOn={line.note ? true : undefined}
                onPress={onDetails}
              />
              <IconButton icon="close" label={`Skip ${item.name}`} onPress={() => set({ isSkipped: true })} />
            </View>
          </Cell>
        </>
      )}
    </View>
  );
}

type OfferCellProps = Pick<RowProps, "row" | "item" | "line" | "suggestions" | "onChange">;

/** Shows what fits before anything is typed, and searches the whole price list after that. */
function OfferCell({ row, item, line, suggestions, onChange }: OfferCellProps) {
  const isPicked = line.picked?.name === line.offer;
  const found: PriceSuggestion[] = !line.offer
    ? suggestions.of(item.id)
    : isPicked
      ? []
      : searchLines(suggestions.lines, line.offer, 8).map((one) => asSuggestion(one, item.unit));
  const options = found.map(
    (one): Option => ({
      value: one.line.id,
      label: one.line.product,
      note: [describeLine(one), formatAmount(one.ratePerRfqUnit)].filter(Boolean).join(" · "),
    }),
  );
  return (
    <SuggestCell
      label={`What you offer for ${item.name}`}
      value={line.offer}
      onChange={(offer) => onChange((before) => ({ ...before, offer, picked: null, isAuto: false }))}
      options={options}
      onChoose={(option) => {
        const one = found.find((each) => each.line.id === option.value);
        if (one) onChange((before) => pick(before, one));
      }}
      opensOnFocus
      hasError={needsName(line)}
      row={row}
      column="offer"
      placeholder={suggestions.lines.length ? "Pick from your list" : "What you offer"}
    />
  );
}
