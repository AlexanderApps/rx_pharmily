import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { TextField } from "@/shared/ui/text-field";
import { useAct } from "../use-act";
import { rejectLink } from "./api";

interface RejectSheetProps {
  requestId: string;
  firstName: string;
  onClose: () => void;
  onDone: () => void;
}

/** Nobody can help with a request, and the person reads why. */
export function RejectSheet({ requestId, firstName, onClose, onDone }: RejectSheetProps) {
  const act = useAct();
  const [reason, setReason] = useState("");
  const [isAsked, setIsAsked] = useState(false);
  const save = async () => {
    setIsAsked(true);
    if (!reason.trim()) return;
    if (await act(() => rejectLink(requestId, reason.trim()), `${firstName} hears that it isn’t possible`, onDone)) onClose();
  };
  return (
    <Sheet
      title="Not possible?"
      note={`${firstName} gets a notification and reads why. Nobody can write in the request after that.`}
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Go back" onPress={onClose} />
          <Button kind="danger" isWide="phone" label="Not possible" busyLabel="Saving" onPress={save} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <TextField
          label="Why"
          placeholder="Nobody in Ghana has it in stock right now"
          value={reason}
          onChange={setReason}
          error={isAsked && !reason.trim() ? "Say why first." : undefined}
          maxLength={500}
          isLong
          autoFocus
        />
      </View>
    </Sheet>
  );
}
