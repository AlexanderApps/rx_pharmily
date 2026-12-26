import { useState } from "react";
import { View } from "react-native";
import { searchMedicines, type Medicine } from "@/features/catalog/api";
import { useNames } from "@/features/reference-data/api";
import { Button } from "@/shared/ui/button";
import { NumberField } from "@/shared/ui/number-field";
import { SearchPicker } from "@/shared/ui/search-picker";
import { Sheet } from "@/shared/ui/sheet";
import { suggestionsFor } from "@/shared/ui/suggest-cell";
import { SwitchRow } from "@/shared/ui/switch-row";
import { TextField } from "@/shared/ui/text-field";
import { newItem, type DraftItem } from "../draft";

export const MEDICINE_NOT_LISTED = "You can ask for it to be added in Formulary.";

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

  const choose = (medicine: Medicine | null) => {
    if (!medicine) return setDraft(null);
    setDraft((before) =>
      before
        ? { ...before, medicineId: medicine.value, name: medicine.label, unit: before.unit || medicine.unit }
        : newItem(medicine),
    );
  };
  const done = (then: (ready: DraftItem) => void) => {
    if (!draft || !draft.quantity || !draft.unit.trim()) return setIsTried(true);
    then({ ...draft, id: item?.id ?? draft.id, note: draft.note.trim() });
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
          label="Medicine"
          placeholder="Search medicine"
          value={draft ? { value: draft.medicineId, label: draft.name } : null}
          onChange={choose}
          search={searchMedicines}
          searchKey={["medicines"]}
          nothingHint={MEDICINE_NOT_LISTED}
          error={isTried && !draft ? "Choose a medicine." : undefined}
        />
        {draft ? (
          <>
            <NumberField
              label="Quantity"
              value={draft.quantity ?? 0}
              onChange={(quantity) => change({ quantity })}
              error={isTried && !draft.quantity ? "Say how many you need." : undefined}
            />
            <View className="gap-2">
              <TextField
                label="Unit"
                placeholder="Box of 100"
                value={draft.unit}
                onChange={(unit) => change({ unit })}
                error={isTried && !draft.unit.trim() ? "Say what you count, such as boxes." : undefined}
              />
              <View className="flex-row flex-wrap gap-2">
                {suggestionsFor(draft.unit, units)
                  .slice(0, MOST_UNITS)
                  .map((unit) => (
                    <Button key={unit} kind="tint" label={unit} onPress={() => change({ unit })} />
                  ))}
              </View>
            </View>
            <SwitchRow
              label="Accept alternatives"
              help="Suppliers may offer another brand or strength."
              isOn={draft.allowsAlternatives}
              onChange={(allowsAlternatives) => change({ allowsAlternatives })}
            />
            <TextField
              label="Note"
              placeholder="Film coated only"
              value={draft.note}
              onChange={(note) => change({ note })}
              maxLength={300}
              isOptional
            />
          </>
        ) : null}
      </View>
    </Sheet>
  );
}
