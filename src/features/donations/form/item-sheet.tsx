import { useState } from "react";
import { View } from "react-native";
import { searchMedicines } from "@/features/catalog/api";
import { useNames } from "@/features/reference-data/api";
import { Button } from "@/shared/ui/button";
import { NumberField } from "@/shared/ui/number-field";
import { SearchPicker } from "@/shared/ui/search-picker";
import { Sheet } from "@/shared/ui/sheet";
import { startingWith } from "@/shared/ui/suggest-cell";
import { TextField } from "@/shared/ui/text-field";
import { shelfLeft } from "@/shared/utils/expiry";
import { itemProblem, newItem, withExpiry, type DraftItem } from "../draft";

const MOST_UNITS = 8;

interface ItemSheetProps {
  /** Null for a new one. */
  item: DraftItem | null;
  onSave: (item: DraftItem) => void;
  /** Saves this one and starts the next, only while adding. */
  onSaveAndNext?: (item: DraftItem) => void;
  onRemove?: () => void;
  onClose: () => void;
}

/** One item on a phone. Adding several in a row keeps the sheet open. */
export function ItemSheet({ item, onSave, onSaveAndNext, onRemove, onClose }: ItemSheetProps) {
  const units = useNames("units_of_measurement");
  const [draft, setDraft] = useState<DraftItem | null>(item);
  const [isTried, setIsTried] = useState(false);
  const change = (values: Partial<DraftItem>) => setDraft((before) => before && { ...before, ...values });
  const choose = (product: string, unit: string, isCustomProduct: boolean) =>
    setDraft((before) =>
      before ? { ...before, product, isCustomProduct, unit: before.unit || unit } : newItem(product, unit, isCustomProduct),
    );
  const done = (then: (ready: DraftItem) => void) => {
    if (!draft || itemProblem(draft)) return setIsTried(true);
    then(draft);
  };

  return (
    <Sheet
      title={item ? "Change item" : "Add item"}
      isOpen
      isTall
      onClose={onClose}
      footer={
        <>
          {onRemove ? <Button kind="danger" isWide label="Remove" onPress={onRemove} /> : null}
          {onSaveAndNext ? <Button kind="outline" isWide label="Add another" onPress={() => done(onSaveAndNext)} /> : null}
          <Button isWide label="Done" onPress={() => done(onSave)} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-2 pt-1">
        <SearchPicker
          label="Medicine or product"
          placeholder="Search medicine or product"
          value={draft ? { value: draft.product, label: draft.product } : null}
          onChange={(medicine) => (medicine ? choose(medicine.label, medicine.unit, false) : setDraft(null))}
          onUseTyped={(product) => choose(product, "", true)}
          search={searchMedicines}
          searchKey={["medicines"]}
          error={isTried && !draft ? "Say what it is." : undefined}
        />
        {draft ? (
          <>
            <NumberField
              label="Quantity"
              value={draft.quantity ?? 0}
              onChange={(quantity) => change({ quantity })}
              error={isTried && !draft.quantity ? "Say how many there are." : undefined}
            />
            <View className="gap-2">
              <TextField
                label="Unit"
                placeholder="Box"
                value={draft.unit}
                onChange={(unit) => change({ unit })}
                error={isTried && !draft.unit.trim() ? "Say what you count, such as boxes." : undefined}
              />
              <View className="flex-row flex-wrap gap-2">
                {startingWith(draft.unit, units)
                  .slice(0, MOST_UNITS)
                  .map((unit) => (
                    <Button key={unit} kind="tint" label={unit} onPress={() => change({ unit })} />
                  ))}
              </View>
            </View>
            <TextField
              label="Expires"
              placeholder="Mar 2027"
              value={draft.expiresText}
              onChange={(text) => change(withExpiry(text))}
              help={draft.expires ? shelfLeft(draft.expires).label : "As it is on the pack: Mar 2027 or 03/27"}
              error={
                !isTried
                  ? undefined
                  : !draft.expires
                    ? "Write it as Mar 2027 or 03/27."
                    : shelfLeft(draft.expires).isOver
                      ? "This has expired, so it can't be given away."
                      : undefined
              }
            />
            <TextField
              label="Batch"
              placeholder="AMX-2291"
              value={draft.batch}
              onChange={(batch) => change({ batch })}
              autoCapitalize="characters"
              isOptional
            />
          </>
        ) : null}
      </View>
    </Sheet>
  );
}
