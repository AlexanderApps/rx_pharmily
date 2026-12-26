import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { rxRfqKeys, saveDraft, setStatus } from "../api";
import { missingInText, whatIsMissing, type Draft, type DraftField } from "../draft";
import { publishQuestion } from "../publish-question";

export interface DraftForm {
  draft: Draft;
  change: (values: Partial<Draft>) => void;
  /** Shown once someone tried to publish, and gone as soon as each is put right. */
  errors: Partial<Record<DraftField, string>>;
  isSaved: boolean;
  isChanged: boolean;
  save: () => Promise<void>;
  publish: () => Promise<void>;
}

/** `start` is a new draft, or one that was saved before. */
export function useDraft(start: Draft, isFromServer: boolean): DraftForm {
  const me = useMe();
  const client = useQueryClient();
  const [draft, setDraft] = useState(start);
  const [saved, setSaved] = useState(isFromServer ? start : null);
  const [tried, setTried] = useState<"save" | "publish" | null>(null);
  const isChanged = draft !== (saved ?? start);
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: isChanged,
    title: "Leave without saving?",
    message: saved ? "The changes since you last saved will be lost." : "This RxRFQ isn't saved yet, so it will be lost.",
    confirmLabel: "Leave",
    cancelLabel: "Keep writing",
  });

  const missing = whatIsMissing(draft);
  const errors = tried === "publish" ? missing : tried === "save" ? { facility: missing.facility } : {};

  const store = async () => {
    if (saved === draft) return;
    await saveDraft(draft, me.id, !saved);
    setSaved(draft);
    // The address now leads back to this draft, also after a refresh.
    if (!isFromServer) router.setParams({ id: draft.id });
    void client.invalidateQueries({ queryKey: rxRfqKeys.all });
  };

  const save = async (): Promise<void> => {
    if (!draft.facilityId) {
      setTried((before) => before ?? "save");
      toast.info("Choose who is asking first");
      return;
    }
    try {
      await store();
      toast.success("Draft saved");
    } catch (error) {
      toast.error(`Draft not saved. ${toAppError(error).message}`);
    }
  };

  const publish = async (): Promise<void> => {
    if (Object.keys(missing).length) {
      setTried("publish");
      toast.info(missingInText(missing));
      return;
    }
    if (!(await confirm(publishQuestion(draft.scope)))) return;
    try {
      // First everything about it, then the step that tells suppliers.
      await store();
      await setStatus({ id: draft.id, publishedAt: null }, "published");
    } catch (error) {
      toast.error(`Not published. ${toAppError(error).message}`);
      return;
    }
    toast.success("RxRFQ published");
    allowLeaving();
    await client.invalidateQueries({ queryKey: rxRfqKeys.all });
    router.replace(`/rfqs/record?view=mine&id=${draft.id}` as Href);
  };

  return {
    draft,
    change: (values) => setDraft((before) => ({ ...before, ...values })),
    errors,
    isSaved: !!saved,
    isChanged,
    save,
    publish,
  };
}
