import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { TextField } from "@/shared/ui/text-field";
import { useAct } from "./use-act";

interface ReasonSheetProps {
  /** A question: "Not possible?" */
  title: string;
  /** Who reads it, and what happens. */
  note: string;
  /** "Why", or "Why? They read this." */
  label?: string;
  placeholder?: string;
  /** What the button does: "Not possible". */
  button: string;
  /** False while the rest isn't filled in right. */
  canSave?: boolean;
  save: (reason: string) => Promise<unknown>;
  said: string;
  /** More to fill in before the reason, such as for how long. */
  children?: ReactNode;
  onClose: () => void;
  onDone?: () => void;
}

/** A no, or something that restricts someone. They always read why. */
export function ReasonSheet({ title, note, label = "Why", placeholder, button, canSave = true, save, said, children, onClose, onDone }: ReasonSheetProps) {
  const act = useAct();
  const [reason, setReason] = useState("");
  const [isAsked, setIsAsked] = useState(false);
  const send = async () => {
    setIsAsked(true);
    if (!reason.trim() || !canSave) return;
    if (await act(() => save(reason.trim()), said, onDone)) onClose();
  };
  return (
    <Sheet
      title={title}
      note={note}
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Go back" onPress={onClose} />
          <Button kind="danger" isWide="phone" label={button} busyLabel="Saving" onPress={send} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-1 pt-2">
        {children}
        <TextField
          label={label}
          placeholder={placeholder}
          value={reason}
          onChange={setReason}
          error={isAsked && !reason.trim() ? "Say why first." : undefined}
          maxLength={500}
          isLong
          autoFocus={!children}
        />
      </View>
    </Sheet>
  );
}
