import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { TextField } from "@/shared/ui/text-field";
import type { DraftItem } from "../draft";

interface ItemNoteProps {
  item: DraftItem;
  onSave: (note: string) => void;
  onClose: () => void;
}

/** What suppliers should know about one item. There is no room for it in the table. */
export function ItemNote({ item, onSave, onClose }: ItemNoteProps) {
  const [note, setNote] = useState(item.note);
  return (
    <Sheet
      title={item.name}
      note="Suppliers see this under the item."
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button
            isWide="phone"
            label="Done"
            onPress={() => {
              onSave(note.trim());
              onClose();
            }}
          />
        </>
      }
    >
      <View className="px-5 pt-1">
        <TextField label="Note" placeholder="Film coated only" value={note} onChange={setNote} maxLength={300} autoFocus isLong />
      </View>
    </Sheet>
  );
}
