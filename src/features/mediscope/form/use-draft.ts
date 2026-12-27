import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { mediscopeKeys, saveSearch, setStatus } from "../api";
import { whatIsMissing, type Draft, type Missing } from "../draft";
import { publishQuestion } from "../publish-question";

export interface DraftForm {
  draft: Draft;
  change: (values: Partial<Draft>) => void;
  /** Shown once someone tried to publish, and gone as soon as each is put right. */
  errors: Missing;
  isSaved: boolean;
  isChanged: boolean;
  save: () => Promise<void>;
  /** Publishes a draft, or saves what changed in a search that is already open. */
  finish: () => Promise<void>;
}

export type StartFrom = "nothing" | "draft" | "open";

export function useDraft(start: Draft, from: StartFrom): DraftForm {
  const me = useMe();
  const client = useQueryClient();
  const [draft, setDraft] = useState(start);
  const [saved, setSaved] = useState(from === "nothing" ? null : start);
  const [tried, setTried] = useState<"save" | "finish" | null>(null);
  const isChanged = draft !== (saved ?? start);
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: isChanged,
    title: "Leave without saving?",
    message: saved ? "The changes since you last saved will be lost." : "This search isn't saved yet, so it will be lost.",
    confirmLabel: "Leave",
    cancelLabel: "Keep writing",
  });
  const missing = whatIsMissing(draft);
  const errors: Missing =
    tried === "finish" ? missing : tried === "save" ? { facility: missing.facility, product: missing.product } : {};
  const refresh = () => client.invalidateQueries({ queryKey: mediscopeKeys.all });

  const store = async () => {
    if (saved === draft) return;
    await saveSearch(draft, me.id, !saved);
    setSaved(draft);
    // The address now leads back to this draft, also after a refresh.
    if (from === "nothing") router.setParams({ id: draft.id });
    void refresh();
  };

  const save = async (): Promise<void> => {
    if (missing.facility || missing.product) {
      setTried((before) => before ?? "save");
      toast.info(missing.product ?? "Choose who is asking first.");
      return;
    }
    try {
      await store();
      toast.success("Draft saved");
    } catch (error) {
      toast.error(`Draft not saved. ${toAppError(error).message}`);
    }
  };

  const finish = async (): Promise<void> => {
    const [first] = Object.values(missing);
    if (first) {
      setTried("finish");
      toast.info(first);
      return;
    }
    const isOpen = from === "open";
    if (!isOpen && !(await confirm(publishQuestion(draft.scope)))) return;
    try {
      // First everything about it, then the step that tells pharmacies.
      await store();
      if (!isOpen) await setStatus({ id: draft.id, publishedAt: null }, "published");
    } catch (error) {
      toast.error(`${isOpen ? "Not saved" : "Not published"}. ${toAppError(error).message}`);
      return;
    }
    toast.success(isOpen ? "Changes saved" : "Search published");
    allowLeaving();
    await refresh();
    router.replace(`/mediscope/record?view=mine&id=${draft.id}` as Href);
  };

  return {
    draft,
    change: (values) => setDraft((before) => ({ ...before, ...values })),
    errors,
    isSaved: !!saved,
    isChanged,
    save,
    finish,
  };
}
