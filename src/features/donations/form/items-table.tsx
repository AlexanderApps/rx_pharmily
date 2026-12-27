import { useState } from "react";
import { View } from "react-native";
import { searchMedicines } from "@/features/catalog/api";
import { useNames } from "@/features/reference-data/api";
import { CellInput } from "@/shared/ui/cell-input";
import { EmptyCell } from "@/shared/ui/empty-cell";
import { IconButton } from "@/shared/ui/icon-button";
import { SearchPicker } from "@/shared/ui/search-picker";
import { startingWith, SuggestCell, toOptions } from "@/shared/ui/suggest-cell";
import { Cell, HeadCell, TableHead } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { shelfLeft } from "@/shared/utils/expiry";
import { newId } from "@/shared/utils/new-id";
import { toQuantity } from "@/shared/utils/quantity";
import { newItem, withExpiry, type DraftItem } from "../draft";

const COLUMNS = {
  product: { grow: 1 },
  quantity: { width: 76 },
  unit: { width: 104 },
  batch: { width: 104 },
  expires: { width: 112 },
  buttons: { width: 36 },
};

interface ItemsTableProps {
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
  /** Marks the cells that aren't right yet. */
  showsErrors: boolean;
}

/** What is given, typed straight into the table on a PC. The last row is always empty. */
export function ItemsTable({ items, onChange, showsErrors }: ItemsTableProps) {
  const units = useNames("units_of_measurement");
  // The empty row's id. It becomes the item's own, so the cursor stays where it was.
  const [nextId, setNextId] = useState(newId);

  const update = (id: string, values: Partial<DraftItem>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...values } : item)));
  const choose = (id: string, product: string, unit: string, isCustomProduct: boolean) => {
    const item = items.find((one) => one.id === id);
    if (item) return update(id, { product, isCustomProduct, unit: item.unit || unit });
    onChange([...items, newItem(product, unit, isCustomProduct, id)]);
    setNextId(newId());
  };

  const rows: (DraftItem | null)[] = [...items, null];
  return (
    <View role="table" aria-label="Items" className="-mx-[18px]">
      <TableHead isInCard>
        <HeadCell label="Medicine or product" {...COLUMNS.product} />
        <HeadCell label="Quantity" isEnd {...COLUMNS.quantity} />
        <HeadCell label="Unit" {...COLUMNS.unit} />
        <HeadCell label="Batch (optional)" {...COLUMNS.batch} />
        <HeadCell label="Expires" {...COLUMNS.expires} />
        <HeadCell {...COLUMNS.buttons} />
      </TableHead>
      {rows.map((item, row) => (
        <View key={item?.id ?? nextId} role="row" className="min-h-[46px] flex-row items-center gap-3 border-b border-line px-[18px] py-1.5">
          <Cell {...COLUMNS.product}>
            <View className="w-full">
              <SearchPicker
                label={item ? `Product ${row + 1}` : "New product"}
                isLabelHidden
                placeholder="Type a product name"
                value={item ? { value: item.product, label: item.product } : null}
                onChange={(medicine) => medicine && choose(item?.id ?? nextId, medicine.label, medicine.unit, false)}
                onUseTyped={(product) => choose(item?.id ?? nextId, product, "", true)}
                search={searchMedicines}
                searchKey={["medicines"]}
                cell={{ row, column: "product", next: "quantity" }}
              />
            </View>
          </Cell>
          <Cell {...COLUMNS.quantity}>
            {item ? (
              <CellInput
                label={`Quantity of ${item.product}`}
                value={item.quantity ? String(item.quantity) : ""}
                onChange={(text) => update(item.id, { quantity: toQuantity(text) })}
                row={row}
                column="quantity"
                enterTo="product"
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
                label={`Unit of ${item.product}`}
                value={item.unit}
                onChange={(unit) => update(item.id, { unit })}
                options={toOptions(startingWith(item.unit, units))}
                onChoose={(unit) => update(item.id, { unit: unit.value })}
                row={row}
                column="unit"
                enterTo="product"
                placeholder="Unit"
                hasError={showsErrors && !item.unit.trim()}
              />
            ) : (
              <EmptyCell text="Unit" />
            )}
          </Cell>
          <Cell {...COLUMNS.batch}>
            {item ? (
              <CellInput
                label={`Batch of ${item.product}`}
                value={item.batch}
                onChange={(batch) => update(item.id, { batch })}
                row={row}
                column="batch"
                enterTo="product"
                placeholder="Batch"
              />
            ) : (
              <EmptyCell text="Batch" />
            )}
          </Cell>
          <Cell {...COLUMNS.expires}>
            {item ? (
              <CellInput
                label={`Expiry of ${item.product}, such as Mar 2027`}
                value={item.expiresText}
                onChange={(text) => update(item.id, withExpiry(text))}
                row={row}
                column="expires"
                enterTo="product"
                placeholder="Mar 2027"
                hasError={showsErrors && (!item.expires || shelfLeft(item.expires).isOver)}
              />
            ) : (
              <EmptyCell text="Mar 2027" />
            )}
          </Cell>
          <Cell {...COLUMNS.buttons}>
            {item ? (
              <IconButton
                icon="trash-can-outline"
                label={`Remove ${item.product}`}
                onPress={() => onChange(items.filter((one) => one.id !== item.id))}
              />
            ) : null}
          </Cell>
        </View>
      ))}
      <Text kind="help" tone="faint" className="px-[18px] pt-3">
        Tab moves across, Enter starts the next item. Write the expiry as it is on the pack: Mar 2027 or 03/27.
      </Text>
    </View>
  );
}
