import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { useAct } from "../use-act";
import { addItem, changeItem, refreshPickers } from "./api";
import { itemErrors, toItem, type ChoiceList, type ListItem } from "./lists";

interface ItemSheetProps {
  list: ChoiceList;
  /** Nothing for a new one. */
  item: ListItem | null;
  others: ListItem[];
  onClose: () => void;
}

export function ItemSheet({ list, item, others, onClose }: ItemSheetProps) {
  const client = useQueryClient();
  const act = useAct();
  // The id is the same for every try, so that it can't arrive twice.
  const [draft, setDraft] = useState<ListItem>(() => item ?? toItem(list, { id: newId() }));
  const [isAsked, setIsAsked] = useState(false);
  const errors = itemErrors(list, draft, others);
  const [first] = list.columns;
  const save = async () => {
    setIsAsked(true);
    if (Object.keys(errors).length) return;
    const called = draft[first.key].trim();
    if (!(await act(() => (item ? changeItem(list, draft) : addItem(list, draft)), item ? `${called} is changed` : `People can choose ${called} now`))) return;
    void refreshPickers(client);
    onClose();
  };
  return (
    <Sheet
      title={item ? `Change ${item[first.key]}` : `Add ${list.one}`}
      note={item ? "What was saved with the old name keeps it." : undefined}
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label={item ? "Save" : "Add"} busyLabel="Saving" onPress={save} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-1 pt-2">
        {list.columns.map(({ key, label, isOptional, isLong, max }, index) => (
          <TextField
            key={key}
            label={label}
            isOptional={isOptional}
            isLong={isLong}
            isLow={isLong}
            value={draft[key]}
            onChange={(value) => setDraft({ ...draft, [key]: value })}
            error={isAsked ? errors[key] : undefined}
            maxLength={max}
            autoFocus={index === 0}
          />
        ))}
      </View>
    </Sheet>
  );
}
