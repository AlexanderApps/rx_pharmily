import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { isSameName, useSimilar } from "@/features/formulary/api";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { newId } from "@/shared/utils/new-id";
import { useAct } from "../use-act";
import { addMedicine, changeMedicine, refreshFormulary, type MedicineItem } from "./api";
import { medicineErrors, NO_MEDICINE, type MedicineDraft } from "./medicine";
import { MedicineFields } from "./medicine-fields";

/** Adds a medicine, or changes one. */
export function MedicineSheet({ medicine, onClose }: { medicine: MedicineItem | null; onClose: () => void }) {
  const me = useMe();
  const client = useQueryClient();
  const act = useAct();
  // The id is the same for every try, so that it can't arrive twice.
  const [id] = useState(() => medicine?.id ?? newId());
  const [draft, setDraft] = useState<MedicineDraft>(medicine ?? NO_MEDICINE);
  const [isAsked, setIsAsked] = useState(false);
  const similar = useSimilar(useDebounced(draft.name.trim(), 300));
  const twin = similar.find(({ value, label }) => value !== id && isSameName(label, draft.name));
  const errors = { ...medicineErrors(draft), ...(twin && draft.name.trim() ? { name: "This name is in the formulary already." } : {}) };
  const save = async () => {
    setIsAsked(true);
    if (Object.keys(errors).length) return;
    const isSaved = await act(
      () => (medicine ? changeMedicine(id, draft, me.id) : addMedicine(id, draft, me.id)),
      medicine ? `${draft.name.trim()} is changed` : `${draft.name.trim()} is in the formulary`,
    );
    if (!isSaved) return;
    void refreshFormulary(client);
    onClose();
  };
  return (
    <Sheet
      title={medicine ? "Change this medicine" : "Add a medicine"}
      note={medicine ? "Requests and quotes that use it show the new name too." : undefined}
      isOpen
      isWide
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label={medicine ? "Save" : "Add it"} busyLabel="Saving" onPress={save} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <MedicineFields draft={draft} errors={isAsked ? errors : {}} onChange={(values) => setDraft({ ...draft, ...values })} />
      </View>
    </Sheet>
  );
}
