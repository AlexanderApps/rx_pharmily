import { useState } from "react";
import { useConfirmStore, type ConfirmOptions } from "@/shared/hooks/use-confirm";
import { Button } from "./button";
import { Sheet } from "./sheet";

/** Shows what confirm() asks. One for the whole app, in OverlayProvider. */
export function ConfirmSheet() {
  const pending = useConfirmStore((state) => state.pending);
  const answer = useConfirmStore((state) => state.answer);
  // The last question stays readable while the sheet slides away.
  const [last, setLast] = useState<ConfirmOptions | null>(null);
  if (pending && pending !== last) setLast(pending);
  const shown = pending ?? last;

  return (
    <Sheet
      title={shown?.title ?? ""}
      note={shown?.message}
      isOpen={!!pending}
      onClose={() => answer(false)}
      footer={
        <>
          {shown?.messageOnly ? null : (
            <Button
              kind="outline"
              isWide="phone"
              label={shown?.cancelLabel ?? "Cancel"}
              onPress={() => answer(false)}
            />
          )}
          <Button
            kind={shown?.destructive ? "delete" : "main"}
            isWide="phone"
            label={shown?.confirmLabel ?? "Continue"}
            onPress={() => answer(true)}
          />
        </>
      }
    />
  );
}
