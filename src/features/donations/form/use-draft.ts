import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { PartlySent } from "@/lib/change-rows";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { donationKeys, saveDonation } from "../api";
import { recordHref } from "../donation-lists";
import { whatIsMissing, type Draft, type Missing } from "../draft";

export interface DraftForm {
  draft: Draft;
  change: (values: Partial<Draft>) => void;
  /** Shown once someone tried to post it, and gone as soon as each is put right. */
  errors: Missing;
  isChanged: boolean;
  /** Posts a new donation, or saves what changed in one that is posted. */
  finish: () => Promise<void>;
}

export function useDraft(start: Draft, isPosted: boolean): DraftForm {
  const me = useMe();
  const client = useQueryClient();
  const [draft, setDraft] = useState(start);
  const [isTried, setIsTried] = useState(false);
  const isChanged = draft !== start;
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: isChanged,
    title: isPosted ? "Leave without saving?" : "Leave without posting?",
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
    if (!isPosted) {
      const isSure = await confirm({
        title: "Post this donation?",
        message:
          draft.scope === "All"
            ? "Every facility can see it and ask for some. They get a notification."
            : "The facilities you chose can see it and ask for some. They get a notification.",
        confirmLabel: "Post it",
      });
      if (!isSure) return;
    }
    try {
      await saveDonation(draft, isPosted ? start : null, me.id);
    } catch (error) {
      toast.error(
        error instanceof PartlySent
          ? `Only part of it was ${isPosted ? "saved" : "posted"}. Press ${isPosted ? "Save changes" : "Post donation"} again to finish it.`
          : `${isPosted ? "Not saved" : "Not posted"}. ${toAppError(error).message}`,
      );
      return;
    }
    toast.success(isPosted ? "Changes saved" : "Donation posted");
    allowLeaving();
    await client.invalidateQueries({ queryKey: donationKeys.all });
    router.replace(recordHref({ id: draft.id, view: "mine" }));
  };

  return {
    draft,
    change: (values) => setDraft((before) => ({ ...before, ...values })),
    errors: isTried ? missing : {},
    isChanged,
    finish,
  };
}
