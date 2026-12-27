import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import type { Media } from "@/features/media/media";
import { toAppError } from "@/lib/app-error";
import { PartlySent } from "@/lib/change-rows";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { adKeys, saveAd } from "../api";
import { whatIsMissing, type Draft, type Missing } from "../draft";

export interface DraftForm {
  draft: Draft;
  change: (values: Partial<Draft>) => void;
  changeMedia: (change: (before: Media[]) => Media[]) => void;
  /** Shown once someone tried to send it, and gone as soon as each is put right. */
  errors: Missing;
  isChanged: boolean;
  /** Sends a new ad, or one that was changed back to review. */
  finish: () => Promise<void>;
}

interface DraftOptions {
  isNew: boolean;
  isPaid: boolean;
  /** What the button says. */
  sendLabel: string;
}

export function useDraft(start: Draft, { isNew, isPaid, sendLabel }: DraftOptions): DraftForm {
  const me = useMe();
  const client = useQueryClient();
  const [draft, setDraft] = useState(start);
  const [isTried, setIsTried] = useState(false);
  const isChanged = draft !== start;
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: isChanged,
    title: "Leave without sending?",
    message: "What you filled in will be lost.",
    confirmLabel: "Leave",
    cancelLabel: "Keep writing",
  });
  const missing = whatIsMissing(draft);

  const finish = async (): Promise<void> => {
    const [first] = Object.values(missing);
    if (first) {
      setIsTried(true);
      toast.info(first);
      return;
    }
    try {
      await saveAd(draft, me.id, isNew);
    } catch (error) {
      const { kind, message } = toAppError(error);
      toast.error(
        error instanceof PartlySent
          ? `It was sent without its photos. Press ${sendLabel} again to add them.`
          : `Not sent. ${kind === "not-allowed" && !isNew ? "An admin has decided on it meanwhile." : message}`,
      );
      return;
    }
    toast.success(isPaid ? "Ad sent to review" : `Ad ${isNew ? "sent" : "saved"}. It goes to review once you have paid.`);
    allowLeaving();
    await client.invalidateQueries({ queryKey: adKeys.all });
    router.replace(`/ads/record?view=mine&id=${draft.id}` as Href);
  };

  return {
    draft,
    change: (values) => setDraft((before) => ({ ...before, ...values })),
    changeMedia: (change) => setDraft((before) => ({ ...before, media: change(before.media) })),
    errors: isTried ? missing : {},
    isChanged,
    finish,
  };
}
