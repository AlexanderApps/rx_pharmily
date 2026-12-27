import { router, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Page } from "@/shared/layout/page";
import { goBack } from "@/shared/layout/phone-header";
import { FieldRow } from "@/shared/layout/form-page";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { OptionList, type Option } from "@/shared/ui/options";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SearchField } from "@/shared/ui/search-field";
import { Sheet } from "@/shared/ui/sheet";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { formatAmount, formatCurrency } from "@/shared/utils/format";
import type { RxRfqItemLine } from "../api";
import { toQuantity } from "@/shared/utils/quantity";
import { CostsCard } from "./costs-card";
import { needsName, pick, priceOf, stateOf, totalOf, typePrice, type LineState, type QuoteLine } from "./quote-draft";
import { quotePage } from "./quote-page";
import { TermsFields } from "./terms-fields";
import type { QuoteForm } from "./use-quote";
import { asSuggestion, describeLine, searchLines } from "./use-suggestions";

const hrefOf = (requestId: string, rest: string) => `/rfqs/send?id=${requestId}&${rest}` as Href;

/** The first page: every item, with the ones that still need a price on top. */
export function QuoteItemsPage({ form }: { form: QuoteForm }) {
  const { request, draft, totals, suggestions } = form;
  const page = quotePage(form);
  const rows = (state: LineState) =>
    request.items.flatMap((item) => {
      const line = draft.lines.find((one) => one.itemId === item.id);
      return line && stateOf(line) === state ? { item, line } : [];
    });
  const groups = [
    { title: `${totals.left} left to price or skip`, rows: rows("left") },
    { title: `${totals.priced} priced`, rows: rows("priced") },
    { title: "Not offered", rows: rows("skipped") },
  ].filter((group) => group.rows.length);

  return (
    <Page
      {...page}
      subtitle={`${request.code}, ${request.facilityName}`}
      total={{
        label: `${totals.priced} of ${request.items.length} items`,
        value: formatCurrency(totals.grand, request.currency),
      }}
      actions={[
        {
          label: "Next: costs and terms",
          icon: "arrow-right",
          kind: "main",
          lockedReason: totals.priced ? undefined : "Price at least one item first",
          onPress: () => router.push(hrefOf(request.id, "step=terms")),
        },
        ...(page.actions ?? []).filter((action) => action.kind === "menu"),
      ]}
    >
      <ScrollView contentContainerClassName="gap-3 p-4 pb-6">
        <TimeLeftBanner deadline={request.deadline} />
        {suggestions.hasFailed ? (
          <Banner tone="amber" icon="alert-circle-outline" title="Your price list didn't load." text="You can still type the prices." />
        ) : null}
        {groups.map((group) => (
          <View key={group.title} className="gap-2 pt-1">
            <Text kind="label" tone="quiet" role="heading" aria-level={2} className="font-semibold">
              {group.title}
            </Text>
            <View className="rounded-2xl border border-line bg-card pl-3.5 pr-2">
              {group.rows.map(({ item, line }, index) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  line={line}
                  currency={request.currency}
                  isFirst={!index}
                  onPress={() => router.push(hrefOf(request.id, `item=${item.id}`))}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Page>
  );
}

interface ItemRowProps {
  item: RxRfqItemLine;
  line: QuoteLine;
  currency: string;
  isFirst: boolean;
  onPress: () => void;
}

function ItemRow({ item, line, currency, isFirst, onPress }: ItemRowProps) {
  const state = stateOf(line);
  const text = {
    left: `${item.quantity} × ${item.unit}, needs a price`,
    priced: `${line.quantity} × ${formatCurrency(priceOf(line), currency)}${line.isAlternative ? ", alternative" : ""}`,
    skipped: `${item.quantity} × ${item.unit}`,
  }[state];
  return (
    <Pressable
      role="button"
      aria-label={`${item.name}, ${text}`}
      onPress={onPress}
      className={`min-h-[60px] flex-row items-center gap-2.5 py-2 active:opacity-70 ${isFirst ? "" : "border-t border-line"}`}
    >
      <View className="min-w-0 flex-1">
        <Text kind="strong" tone={state === "skipped" ? "quiet" : "text"}>
          {item.name}
        </Text>
        <Text kind="help" tone={state === "left" ? "amber" : "faint"}>
          {text}
        </Text>
      </View>
      {state === "priced" ? <Text className="font-semibold tabular-nums">{formatAmount(totalOf(line))}</Text> : null}
      <Icon name="chevron-right" size={20} tone="faint" />
    </Pressable>
  );
}

/** One item: what fits from the price list, then the quantity and the price. */
export function QuoteItemPage({ form, item, line }: { form: QuoteForm; item: RxRfqItemLine; line: QuoteLine }) {
  const { request, draft, suggestions, changeLine } = form;
  const [isSearching, setIsSearching] = useState(false);
  const [isTried, setIsTried] = useState(false);
  const found = suggestions.of(item.id);
  const isPriced = stateOf(line) === "priced";
  const set = (values: Partial<QuoteLine>) =>
    changeLine(item.id, (before) => ({ ...before, ...values, isSkipped: false, isAuto: false }));
  const picked = found.find((one) => one.line.product === line.picked?.name && (one.line.itemCode ?? null) === line.picked.code);
  const backToItems = `/rfqs/send?id=${request.id}` as Href;

  /** The next one without a price, in the order they were asked for. Then back to all of them. */
  const goOn = () => {
    const at = request.items.findIndex((one) => one.id === item.id);
    const next = [...request.items.slice(at + 1), ...request.items.slice(0, at)].find((one) => {
      const other = draft.lines.find((each) => each.itemId === one.id);
      return other && stateOf(other) === "left";
    });
    if (next) router.setParams({ item: next.id });
    else goBack(backToItems);
  };

  return (
    <Page
      title={item.name}
      subtitle={`They need ${item.quantity} × ${item.unit}`}
      back={{ label: "Send quote", href: backToItems }}
      actions={[
        {
          label: "Skip item",
          icon: "close",
          onPhone: "bar",
          onPress: () => {
            changeLine(item.id, (before) => ({ ...before, isSkipped: true }));
            goOn();
          },
        },
        {
          label: "Save, next item",
          icon: "arrow-right",
          kind: "main",
          onPress: () => (isPriced && !needsName(line) ? goOn() : setIsTried(true)),
        },
      ]}
    >
      <ScrollView key={item.id} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-6">
        {item.comment ? <Banner tone="grey" icon="comment-outline" title="They wrote:" text={item.comment} /> : null}
        {item.allowsAlternatives ? null : (
          <Banner tone="grey" icon="information-outline" title="No alternatives." text="They want exactly this." />
        )}
        {found.length ? (
          <View className="gap-2">
            <Text kind="label" tone="quiet" role="heading" aria-level={2} className="font-semibold">
              From your price list
            </Text>
            <RadioCards
              label="From your price list"
              value={picked?.line.id ?? null}
              options={found.map((one) => ({
                value: one.line.id,
                label: one.line.product,
                help: describeLine(one),
                end: formatAmount(one.ratePerRfqUnit),
              }))}
              onChange={(id) => {
                const one = found.find((each) => each.line.id === id);
                if (one) changeLine(item.id, (before) => pick(before, one));
              }}
            />
          </View>
        ) : null}
        {suggestions.lines.length ? (
          <View className="-my-2 -ml-2 items-start">
            <Button kind="plain" icon="magnify" label="Search the whole list" onPress={() => setIsSearching(true)} />
          </View>
        ) : null}
        <TextField
          label="You offer"
          placeholder={item.name}
          value={line.offer}
          onChange={(offer) => set({ offer, picked: null })}
          maxLength={200}
          isOptional={!line.isAlternative}
          error={isTried && needsName(line) ? "Say what you offer instead." : undefined}
        />
        <FieldRow isRowOnPhone>
          <TextField
            label="Quantity"
            inputMode="numeric"
            value={line.quantity ? String(line.quantity) : ""}
            onChange={(text) => set({ quantity: toQuantity(text) })}
            error={isTried && !line.quantity ? "Say how many." : undefined}
          />
          <TextField
            label={`Unit price, ${request.currency}`}
            placeholder="0.00"
            inputMode="decimal"
            value={line.price}
            onChange={(price) => changeLine(item.id, (before) => typePrice(before, price))}
            error={isTried && !priceOf(line) ? "Enter a price." : undefined}
          />
        </FieldRow>
        {line.picked?.unitNote ? (
          <Banner tone="amber" icon="alert-circle-outline" title="Check the price." text={line.picked.unitNote} />
        ) : null}
        <View className="min-h-12 flex-row items-center justify-between rounded-xl border border-line bg-card px-3.5">
          <Text tone="quiet">Total</Text>
          <Text className="font-bold tabular-nums">{formatCurrency(totalOf(line), request.currency)}</Text>
        </View>
        {item.allowsAlternatives ? (
          <SwitchRow
            label="This is an alternative"
            help="Another brand, strength or form than they asked for."
            isOn={line.isAlternative}
            onChange={(isAlternative) => set({ isAlternative })}
          />
        ) : null}
        <TextField
          label="Note"
          placeholder="Expires in 10 months"
          value={line.note}
          onChange={(note) => changeLine(item.id, (before) => ({ ...before, note }))}
          maxLength={300}
          isOptional
        />
      </ScrollView>
      {isSearching ? (
        <SearchList
          form={form}
          onPick={(id) => {
            const chosen = suggestions.lines.find((one) => one.id === id);
            if (chosen) changeLine(item.id, (before) => pick(before, asSuggestion(chosen, item.unit)));
            setIsSearching(false);
          }}
          onClose={() => setIsSearching(false)}
        />
      ) : null}
    </Page>
  );
}

function SearchList({ form, onPick, onClose }: { form: QuoteForm; onPick: (id: string) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const options = searchLines(form.suggestions.lines, text).map(
    (line): Option => ({
      value: line.id,
      label: line.product,
      note: [line.unit, formatCurrency(line.rate, form.request.currency)].filter(Boolean).join(" · "),
    }),
  );
  return (
    <Sheet title="Your price list" isOpen isTall onClose={onClose}>
      <View className="px-4 pb-2">
        <SearchField label="Search your price list" value={text} onChange={setText} isAutoFocused />
      </View>
      <OptionList id="price-list" label="Your price list" options={options} value={null} active={-1} onChoose={(option) => onPick(option.value)} />
      {options.length ? null : (
        <Text tone="faint" className="px-5 py-4">
          {text.trim() ? `Nothing matches “${text.trim()}”.` : "Type a name or an item code."}
        </Text>
      )}
    </Sheet>
  );
}

/** The last page, with the button that sends it. */
export function QuoteTermsPage({ form }: { form: QuoteForm }) {
  const { request, totals, send } = form;
  return (
    <Page
      title="Send quote"
      subtitle="Costs and terms"
      back={{ label: "Items", href: `/rfqs/send?id=${request.id}` as Href }}
      total={{ label: "Total", value: formatCurrency(totals.grand, request.currency) }}
      actions={[{ label: "Send quote", icon: "send-outline", kind: "main", busyLabel: "Sending", onPress: send }]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-5 p-4 pb-6">
        <CostsCard form={form} />
        <TermsFields form={form} />
      </ScrollView>
    </Page>
  );
}
