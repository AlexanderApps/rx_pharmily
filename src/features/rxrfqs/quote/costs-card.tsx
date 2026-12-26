import { useState } from "react";
import { Pressable, View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { SelectField } from "@/shared/ui/select-field";
import { Sheet } from "@/shared/ui/sheet";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { formatAmount, parseAmount } from "@/shared/utils/format";
import { newId } from "@/shared/utils/new-id";
import type { RxRfqAdditionalCostType } from "../types/rxrfqs.types";
import { COST_WORDS, priceText, type QuoteCost } from "./quote-draft";
import type { QuoteForm } from "./use-quote";

/** What the quote adds up to, and the costs on top of the items. */
export function CostsCard({ form }: { form: QuoteForm }) {
  const { draft, change, totals, request } = form;
  const [open, setOpen] = useState<QuoteCost | "new" | null>(null);
  const skipped = draft.lines.length - totals.priced;
  const line = "min-h-[46px] flex-row items-center gap-3 border-b border-line py-2 web:md:min-h-9";

  return (
    <View className="gap-1 rounded-2xl border border-line bg-card px-3.5 pb-2 web:md:rounded-xl web:md:bg-surface web:md:px-[18px] web:md:pb-3 web:md:pt-4">
      <Text kind="strong" role="heading" aria-level={2} className="hidden web:md:flex">
        Your quote
      </Text>
      <View>
        <View className={line}>
          <Text tone="quiet" className="mr-auto">
            {totals.priced} {totals.priced === 1 ? "item" : "items"}
          </Text>
          <Text className="font-semibold tabular-nums">{formatAmount(totals.items)}</Text>
        </View>
        {draft.costs.map((cost) => (
          <Pressable
            key={cost.id}
            role="button"
            aria-label={`Change ${cost.label}, ${formatAmount(cost.amount)}`}
            onPress={() => setOpen(cost)}
            className={`${line} hover:opacity-80 active:opacity-70`}
          >
            <Text tone="quiet" className="min-w-0 shrink">
              {cost.label}
              {cost.isRequired ? "" : ", optional"}
            </Text>
            <Icon name="pencil-outline" size={16} tone="faint" />
            <Text className="ml-auto font-semibold tabular-nums">{formatAmount(cost.amount)}</Text>
          </Pressable>
        ))}
        {skipped ? (
          <View className={line}>
            <Text tone="faint">
              {skipped} {skipped === 1 ? "item" : "items"} without a price
            </Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row items-baseline gap-3 pt-2">
        <Text kind="strong" className="mr-auto">
          Total, {request.currency}
        </Text>
        <Text aria-live="polite" className="!text-[20px] font-bold !leading-7 tabular-nums">
          {formatAmount(totals.grand)}
        </Text>
      </View>
      <View className="-ml-2 items-start">
        <Button kind="plain" icon="plus" label={draft.costs.length ? "Add another cost" : "Add delivery or another cost"} onPress={() => setOpen("new")} />
      </View>
      {open ? (
        <CostSheet
          key={open === "new" ? "new" : open.id}
          cost={open === "new" ? null : open}
          currency={request.currency}
          onSave={(cost) =>
            change({
              costs: open === "new" ? [...draft.costs, cost] : draft.costs.map((one) => (one.id === cost.id ? cost : one)),
            })
          }
          onRemove={open === "new" ? undefined : () => change({ costs: draft.costs.filter((one) => one.id !== open.id) })}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </View>
  );
}

interface CostSheetProps {
  cost: QuoteCost | null;
  currency: string;
  onSave: (cost: QuoteCost) => void;
  onRemove?: () => void;
  onClose: () => void;
}

const TYPES = Object.entries(COST_WORDS).map(([value, label]) => ({ value: value as RxRfqAdditionalCostType, label }));

function CostSheet({ cost, currency, onSave, onRemove, onClose }: CostSheetProps) {
  const [type, setType] = useState<RxRfqAdditionalCostType>(cost?.type ?? "delivery");
  const [label, setLabel] = useState(cost?.type === "other" ? cost.label : "");
  const [amount, setAmount] = useState(cost ? priceText(cost.amount) : "");
  const [isRequired, setIsRequired] = useState(cost?.isRequired ?? true);
  const [isTried, setIsTried] = useState(false);
  const value = parseAmount(amount) ?? 0;
  const needsLabel = type === "other" && !label.trim();

  const save = () => {
    if (value <= 0 || needsLabel) return setIsTried(true);
    onSave({
      id: cost?.id ?? newId(),
      type,
      label: type === "other" ? label.trim() : COST_WORDS[type],
      amount: value,
      isRequired,
    });
    onClose();
  };

  return (
    <Sheet
      title={cost ? "Change cost" : "Add a cost"}
      isOpen
      onClose={onClose}
      footer={
        <>
          {onRemove ? (
            <Button
              kind="danger"
              isWide="phone"
              label="Remove"
              onPress={() => {
                onRemove();
                onClose();
              }}
            />
          ) : (
            <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          )}
          <Button isWide="phone" label="Done" onPress={save} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-2 pt-1">
        <SelectField label="Kind of cost" value={type} options={TYPES} onChange={setType} />
        {type === "other" ? (
          <TextField
            label="What it is for"
            placeholder="Cool boxes"
            value={label}
            onChange={setLabel}
            maxLength={80}
            error={isTried && needsLabel ? "Say what it is for." : undefined}
          />
        ) : null}
        <TextField
          label="Amount"
          prefix={currency}
          placeholder="0.00"
          inputMode="decimal"
          value={amount}
          onChange={setAmount}
          error={isTried && value <= 0 ? "Enter an amount above 0." : undefined}
        />
        <SwitchRow
          label="They have to pay this"
          help="Switch it off for something they can leave out."
          isOn={isRequired}
          onChange={setIsRequired}
        />
      </View>
    </Sheet>
  );
}
