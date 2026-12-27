import { View } from "react-native";
import type { Owner } from "@/lib/private-files";
import { confirm } from "@/shared/hooks/use-confirm";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { AskChangeFields } from "./ask-change-fields";
import type { Values } from "./fields";
import { useAskChange } from "./use-ask-change";

export const LEAVE = {
  title: "Leave without sending?",
  message: "What you filled in is lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

export interface AskChangeProps {
  owner: Owner;
  now: Values;
  /** For one that no admin has checked yet. */
  onSave?: (changes: Values) => Promise<unknown>;
}

/** On a PC, over what it changes. A phone has a page for it. */
export function AskChangeDialog({ isOpen, ...props }: AskChangeProps & { isOpen: boolean; onClose: () => void }) {
  return isOpen ? <Dialog {...props} /> : null;
}

function Dialog({ onClose, ...props }: AskChangeProps & { onClose: () => void }) {
  const form = useAskChange(props);
  const close = async () => {
    if (!form.isUnsent || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  return (
    <Sheet
      title={form.isFree ? "Edit the details" : "Ask for a change"}
      isOpen
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
          <Button
            isWide="phone"
            label={form.isFree ? "Save" : "Send to an admin"}
            busyLabel={form.isFree ? "Saving" : "Sending"}
            onPress={async () => {
              if (await form.send()) onClose();
            }}
          />
        </>
      }
    >
      <View className="gap-3.5 px-5 pb-1 pt-1">
        <AskChangeFields {...form} />
      </View>
    </Sheet>
  );
}
