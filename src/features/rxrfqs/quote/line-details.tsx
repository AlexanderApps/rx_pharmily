import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { SwitchRow } from "@/shared/ui/switch-row";
import { TextField } from "@/shared/ui/text-field";
import type { RxRfqItemLine } from "../api";
import type { QuoteLine } from "./quote-draft";

interface LineDetailsProps {
  item: RxRfqItemLine;
  line: QuoteLine;
  onSave: (values: Pick<QuoteLine, "note" | "isAlternative">) => void;
  onClose: () => void;
}

/** What there is no room for in the table: a note, and whether it is something else than asked. */
export function LineDetails({ item, line, onSave, onClose }: LineDetailsProps) {
  const [note, setNote] = useState(line.note);
  const [isAlternative, setIsAlternative] = useState(line.isAlternative);
  return (
    <Sheet
      title={item.name}
      note={item.comment ? `They wrote: ${item.comment}` : undefined}
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button
            isWide="phone"
            label="Done"
            onPress={() => {
              onSave({ note: note.trim(), isAlternative });
              onClose();
            }}
          />
        </>
      }
    >
      <View className="gap-2 px-5 pt-1">
        {item.allowsAlternatives ? (
          <SwitchRow
            label="This is an alternative"
            help="Another brand, strength or form than they asked for."
            isOn={isAlternative}
            onChange={setIsAlternative}
          />
        ) : null}
        <TextField label="Note" placeholder="Expires in 10 months" value={note} onChange={setNote} maxLength={300} isOptional autoFocus isLong />
      </View>
    </Sheet>
  );
}
