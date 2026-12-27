import { useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { amountText } from "@/shared/utils/amount";
import { formatExpiry } from "@/shared/utils/expiry";
import { itemProblem, type DraftItem } from "../draft";
import { ItemSheet } from "./item-sheet";

interface ItemsListProps {
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
  isAdding: boolean;
  onAdding: (isAdding: boolean) => void;
}

/** What is given, on a phone. Tap one to change it. */
export function ItemsList({ items, onChange, isAdding, onAdding }: ItemsListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  // A fresh sheet for each item added, with nothing left in it.
  const [turn, setTurn] = useState(0);
  const open = items.find((item) => item.id === openId);

  return (
    <>
      {items.length ? (
        <View className="rounded-2xl border border-line bg-card px-3.5">
          {items.map((item, index) => {
            const problem = itemProblem(item);
            return (
              <Pressable
                key={item.id}
                role="button"
                aria-label={`Change ${item.product}`}
                onPress={() => setOpenId(item.id)}
                className={`min-h-[60px] flex-row items-center gap-3 py-2.5 active:opacity-70 ${index ? "border-t border-line" : ""}`}
              >
                <View className="min-w-0 flex-1">
                  <Text kind="strong">{item.product}</Text>
                  <Text kind="help" tone={problem ? "amber" : "faint"}>
                    {problem ?? `${amountText(item.quantity ?? 0, item.unit)}, expires ${formatExpiry(item.expires ?? "")}`}
                  </Text>
                </View>
                <Icon name="pencil-outline" size={20} />
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text tone="faint">Add what you are giving away, one by one.</Text>
      )}
      {isAdding ? (
        <ItemSheet
          key={turn}
          item={null}
          onSave={(item) => {
            onChange([...items, item]);
            onAdding(false);
          }}
          onSaveAndNext={(item) => {
            onChange([...items, item]);
            setTurn(turn + 1);
          }}
          onClose={() => onAdding(false)}
        />
      ) : null}
      {open ? (
        <ItemSheet
          key={open.id}
          item={open}
          onSave={(item) => {
            onChange(items.map((one) => (one.id === item.id ? item : one)));
            setOpenId(null);
          }}
          onRemove={() => {
            onChange(items.filter((one) => one.id !== open.id));
            setOpenId(null);
          }}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </>
  );
}
