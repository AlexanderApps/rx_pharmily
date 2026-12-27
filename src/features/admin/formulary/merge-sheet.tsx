import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { unitText } from "@/features/formulary/api";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { RadioCards } from "@/shared/ui/radio-cards";
import { Sheet } from "@/shared/ui/sheet";
import { useAct } from "../use-act";
import { mergeMedicines, refreshFormulary, useMedicineUses, type MedicineItem } from "./api";

interface MergeSheetProps {
  medicines: MedicineItem[];
  onClose: () => void;
  onDone: () => void;
}

const usedText = (uses: number | undefined) => (uses === undefined ? null : uses === 0 ? "not used yet" : `used ${uses.toLocaleString("en")} ${uses === 1 ? "time" : "times"}`);

/** The same medicine is in the formulary more than once. One of them stays. */
export function MergeSheet({ medicines, onClose, onDone }: MergeSheetProps) {
  const client = useQueryClient();
  const act = useAct();
  const uses = useMedicineUses(medicines.map(({ id }) => id));
  const [chosen, setChosen] = useState<string | null>(null);
  // The one that is used most, until they choose.
  const most = [...medicines].sort((a, b) => (uses?.get(b.id) ?? 0) - (uses?.get(a.id) ?? 0))[0];
  const keep = medicines.find(({ id }) => id === chosen) ?? most;
  const merge = async () => {
    const drop = medicines.filter(({ id }) => id !== keep.id).map(({ id }) => id);
    if (!(await act(() => mergeMedicines(keep.id, drop), `Only ${keep.name} is left`))) return;
    void refreshFormulary(client);
    onDone();
  };
  return (
    <Sheet
      title="Which one stays?"
      note="Requests and quotes that use the other one then use this one."
      isOpen
      isWide
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label="Keep this one" busyLabel="Saving" onPress={merge} />
        </>
      }
    >
      <View className="gap-3.5 px-5 pb-1 pt-2">
        <RadioCards
          label="Which one stays"
          value={keep.id}
          onChange={setChosen}
          options={medicines.map((one) => ({
            value: one.id,
            label: one.name,
            help: [one.ingredient, one.strength, unitText(one.unit, Number(one.pack)), usedText(uses?.get(one.id))].filter(Boolean).join(" · "),
          }))}
        />
        <Banner
          tone="amber"
          icon="alert-outline"
          text="You can’t undo this. Check that the active ingredient, strength and form are the same."
        />
      </View>
    </Sheet>
  );
}
