import { useState } from "react";
import { Pressable, View } from "react-native";
import { searchMedicines, type Medicine } from "@/features/catalog/api";
import { useNames } from "@/features/reference-data/api";
import { CellInput } from "@/shared/ui/cell-input";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { SearchPicker } from "@/shared/ui/search-picker";
import { startingWith, SuggestCell, toOptions } from "@/shared/ui/suggest-cell";
import { Cell, HeadCell, TableHead } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { pressOnSpace } from "@/shared/ui/web-props";
import { newId } from "@/shared/utils/new-id";
import { newItem, type DraftItem } from "../draft";
import { ItemNote } from "./item-note";
import { MEDICINE_NOT_LISTED } from "./item-sheet";

const COLUMNS = {
  medicine: { grow: 1 },
  quantity: { width: 84 },
  unit: { width: 150 },
  alternatives: { width: 88 },
  buttons: { width: 76 },
};

interface ItemsTableProps {
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
  /** Marks the cells that are still empty. */
  showsErrors: boolean;
}

/** The items on a PC, typed straight into the table. The last row is always empty. */
export function ItemsTable({ items, onChange, showsErrors }: ItemsTableProps) {
  const units = useNames("units_of_measurement");
  // The empty row's id. It becomes the item's own, so the cursor stays where it was.
  const [nextId, setNextId] = useState(newId);
  const [noteOn, setNoteOn] = useState<string | null>(null);

  const update = (id: string, values: Partial<DraftItem>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...values } : item)));
  const choose = (id: string, medicine: Medicine) => {
    const item = items.find((one) => one.id === id);
    if (item) return update(id, { medicineId: medicine.value, name: medicine.label, unit: item.unit || medicine.unit });
    onChange([...items, newItem(medicine, id)]);
    setNextId(newId());
  };

  const rows: (DraftItem | null)[] = [...items, null];
  return (
    <View role="table" aria-label="Items" className="-mx-[18px]">
      <TableHead isInCard>
        <HeadCell label="Medicine" {...COLUMNS.medicine} />
        <HeadCell label="Quantity" isEnd {...COLUMNS.quantity} />
        <HeadCell label="Unit" {...COLUMNS.unit} />
        <HeadCell label="Alternatives" {...COLUMNS.alternatives} />
        <HeadCell {...COLUMNS.buttons} />
      </TableHead>
      {rows.map((item, row) => (
        <View key={item?.id ?? nextId} role="row" className="min-h-[46px] flex-row items-center gap-3 border-b border-line px-[18px] py-1.5">
          <Cell {...COLUMNS.medicine}>
            <View className="w-full">
              <SearchPicker
                label={item ? `Medicine ${row + 1}` : "New medicine"}
                isLabelHidden
                placeholder="Type a medicine name"
                value={item ? { value: item.medicineId, label: item.name } : null}
                onChange={(medicine) => medicine && choose(item?.id ?? nextId, medicine)}
                search={searchMedicines}
                searchKey={["medicines"]}
                nothingHint={MEDICINE_NOT_LISTED}
                cell={{ row, column: "medicine" }}
              />
            </View>
          </Cell>
          <Cell {...COLUMNS.quantity}>
            {item ? (
              <CellInput
                label={`Quantity for ${item.name}`}
                value={item.quantity ? String(item.quantity) : ""}
                onChange={(text) => update(item.id, { quantity: toQuantity(text) })}
                row={row}
                column="quantity"
                enterTo="medicine"
                placeholder="0"
                isNumber
                hasError={showsErrors && !item.quantity}
              />
            ) : (
              <EmptyCell text="0" isEnd />
            )}
          </Cell>
          <Cell {...COLUMNS.unit}>
            {item ? (
              <SuggestCell
                label={`Unit for ${item.name}`}
                value={item.unit}
                onChange={(unit) => update(item.id, { unit })}
                options={toOptions(startingWith(item.unit, units))}
                onChoose={(unit) => update(item.id, { unit: unit.value })}
                row={row}
                column="unit"
                enterTo="medicine"
                placeholder="Unit"
                hasError={showsErrors && !item.unit.trim()}
              />
            ) : (
              <EmptyCell text="Unit" />
            )}
          </Cell>
          <Cell {...COLUMNS.alternatives}>
            {item ? (
              <AlternativesCell
                name={item.name}
                isOn={item.allowsAlternatives}
                onChange={(allowsAlternatives) => update(item.id, { allowsAlternatives })}
              />
            ) : null}
          </Cell>
          <Cell {...COLUMNS.buttons}>
            {item ? (
              <View className="flex-row">
                <IconButton
                  icon={item.note ? "comment-text-outline" : "comment-plus-outline"}
                  label={item.note ? `Note: ${item.note}` : `Add a note to ${item.name}`}
                  isOn={item.note ? true : undefined}
                  onPress={() => setNoteOn(item.id)}
                />
                <IconButton
                  icon="trash-can-outline"
                  label={`Remove ${item.name}`}
                  onPress={() => onChange(items.filter((one) => one.id !== item.id))}
                />
              </View>
            ) : null}
          </Cell>
        </View>
      ))}
      <Text kind="help" tone="faint" className="px-[18px] pt-3">
        Tab moves across, Enter starts the next item.
      </Text>
      {items.map((item) =>
        item.id === noteOn ? (
          <ItemNote key={item.id} item={item} onSave={(note) => update(item.id, { note })} onClose={() => setNoteOn(null)} />
        ) : null,
      )}
    </View>
  );
}

/** Whole packs only. */
export const toQuantity = (text: string): number | null => Number(text.replace(/\D/g, "").slice(0, 7)) || null;

function AlternativesCell({ name, isOn, onChange }: { name: string; isOn: boolean; onChange: (isOn: boolean) => void }) {
  const toggle = () => onChange(!isOn);
  return (
    <Pressable
      role="checkbox"
      aria-checked={isOn}
      aria-label={`Accept alternatives for ${name}`}
      onPress={toggle}
      className="min-h-[34px] w-full flex-row items-center gap-1.5 rounded-md px-2 hover:bg-sunken"
      {...pressOnSpace(toggle)}
    >
      <Icon name={isOn ? "check-circle-outline" : "circle-outline"} size={18} tone={isOn ? "green" : "faint"} />
      <Text tone={isOn ? "text" : "faint"}>{isOn ? "Yes" : "No"}</Text>
    </Pressable>
  );
}

function EmptyCell({ text, isEnd = false }: { text: string; isEnd?: boolean }) {
  return (
    <View aria-hidden className={`min-h-[34px] w-full justify-center rounded-lg border border-line px-2.5 ${isEnd ? "items-end" : ""}`}>
      <Text tone="faint">{text}</Text>
    </View>
  );
}
