import { useState } from "react";
import { View } from "react-native";
import { searchMedicines, type Medicine } from "@/features/catalog/api";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { SearchPicker } from "@/shared/ui/search-picker";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { newItem, type DraftItem } from "../draft";
import { mainWord, matchMedicine, MOST_LINES, readList, type PastedLine } from "../utils/paste-list";
import { MEDICINE_NOT_LISTED } from "./item-sheet";

interface Row extends PastedLine {
  id: string;
  medicine: Medicine | null;
}

const AT_ONCE = 6;
const MOST_FOUND = 60;

/** Looks each medicine up once, a few at a time. */
async function findAll(lines: PastedLine[]): Promise<Row[]> {
  const words = [...new Set(lines.map((line) => mainWord(line.name)).filter(Boolean))];
  const found = new Map<string, Medicine[]>();
  for (let at = 0; at < words.length; at += AT_ONCE) {
    const some = words.slice(at, at + AT_ONCE);
    const results = await Promise.all(some.map((word) => searchMedicines(word, undefined, MOST_FOUND)));
    some.forEach((word, index) => found.set(word, results[index]));
  }
  return lines.map((line) => ({
    ...line,
    id: newId(),
    medicine: matchMedicine(line.name, found.get(mainWord(line.name)) ?? []),
  }));
}

/** From a spreadsheet, a chat or an email to items, with a look at what was found in between. */
export function PasteList({ onAdd, onClose }: { onAdd: (items: DraftItem[]) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const lines = readList(text);
  const ready = rows?.flatMap(({ id, medicine, quantity, unit }) =>
    medicine ? { ...newItem(medicine, id), quantity, unit: unit || medicine.unit } : [],
  );
  const left = (rows?.length ?? 0) - (ready?.length ?? 0);
  const count = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

  const find = async () => {
    try {
      setRows(await findAll(lines));
    } catch (error) {
      toast.error(toAppError(error).message);
    }
  };

  return (
    <Sheet
      title={rows ? "Check the medicines" : "Paste a list"}
      note={
        rows
          ? "Change any that isn't right. The ones without a medicine are left out."
          : `One medicine on each line, from a spreadsheet or a message. Up to ${MOST_LINES}.`
      }
      isOpen
      isTall
      onClose={onClose}
      footer={
        rows && ready ? (
          <>
            <Button kind="outline" isWide="phone" label="Back" onPress={() => setRows(null)} />
            <Button
              isWide="phone"
              label={`Add ${count(ready.length)}`}
              isDisabled={!ready.length}
              onPress={() => {
                onAdd(ready);
                onClose();
              }}
            />
          </>
        ) : (
          <>
            <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
            <Button isWide="phone" label="Find medicines" busyLabel="Finding" isDisabled={!lines.length} onPress={find} />
          </>
        )
      }
    >
      <View className="gap-3 px-5 pb-2 pt-1">
        {rows ? (
          <>
            {left ? (
              <Banner
                tone="amber"
                icon="alert-circle-outline"
                title={`${count(left)} not found for sure.`}
                text="Choose the medicine yourself."
                isTall
              />
            ) : null}
            {rows.map((row) => (
              <View key={row.id} className="gap-1 border-b border-line pb-3">
                <Text kind="help" tone="faint">
                  {row.text}
                </Text>
                <SearchPicker
                  label={`Medicine for ${row.text}`}
                  isLabelHidden
                  placeholder="Choose the medicine"
                  value={row.medicine}
                  onChange={(medicine) => setRows(rows.map((one) => (one.id === row.id ? { ...one, medicine } : one)))}
                  search={searchMedicines}
                  searchKey={["medicines"]}
                  nothingHint={MEDICINE_NOT_LISTED}
                />
                <Text kind="help" tone={row.quantity ? "quiet" : "amber"}>
                  {row.quantity
                    ? `Quantity ${row.quantity}${row.unit || row.medicine?.unit ? `, ${row.unit || row.medicine?.unit}` : ""}`
                    : "No quantity found. Type it in the table."}
                </Text>
              </View>
            ))}
          </>
        ) : (
          <TextField
            label="Your list"
            placeholder={"Amoxicillin 500 mg caps, 120 boxes\nArtesunate 60 mg injection, 50 vials"}
            value={text}
            onChange={setText}
            help={lines.length ? `${count(lines.length)} read` : undefined}
            autoFocus
            isLong
          />
        )}
      </View>
    </Sheet>
  );
}
