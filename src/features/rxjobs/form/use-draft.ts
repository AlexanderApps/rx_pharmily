import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { jobKeys, saveJob, type EmployerOption } from "../api";
import { whatIsMissing, type Draft, type Missing } from "../draft";

export interface DraftForm {
  draft: Draft;
  employers: EmployerOption[];
  change: (values: Partial<Draft>) => void;
  /** Shown once someone tried to post it, and gone as soon as each is put right. */
  errors: Missing;
  isChanged: boolean;
  /** Posts a new job, or saves what changed in one that is posted. */
  finish: () => Promise<void>;
}

export function useDraft(start: Draft, employers: EmployerOption[], isPosted: boolean): DraftForm {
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
    if (
      !isPosted &&
      !(await confirm({
        title: "Post this job?",
        message: "Everyone on RxPharmily can see it and apply. People looking for work get a notification.",
        confirmLabel: "Post it",
      }))
    ) {
      return;
    }
    const { employer } = draft;
    const name = employers.find((one) => isSame(one.employer, employer))?.name ?? "";
    try {
      await saveJob(draft, name, me.id, !isPosted);
    } catch (error) {
      toast.error(`${isPosted ? "Not saved" : "Not posted"}. ${toAppError(error).message}`);
      return;
    }
    toast.success(isPosted ? "Changes saved" : "Job posted");
    allowLeaving();
    await client.invalidateQueries({ queryKey: jobKeys.all });
    router.replace(`/jobs/record?view=mine&id=${draft.id}` as Href);
  };

  return {
    draft,
    employers,
    change: (values) => setDraft((before) => ({ ...before, ...values })),
    errors: isTried ? missing : {},
    isChanged,
    finish,
  };
}

/** Whether two answers to "who is hiring" are the same one. Another name is always just "other". */
export const isSame = (one: Draft["employer"], other: Draft["employer"]): boolean =>
  !!one &&
  !!other &&
  one.kind === other.kind &&
  (one.kind === "other" || other.kind === "other" || one.id === other.id);
