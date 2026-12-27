import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import type { Media } from "@/features/media/media";
import { toAppError } from "@/lib/app-error";
import { PartlySent } from "@/lib/change-rows";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { postKeys, savePost } from "../api";
import { newPostDraft, whatIsMissingInPost, type MissingInPost, type PostDraft } from "../draft";
import type { PostType } from "../types/posts.types";

const QUESTION = {
  title: "Leave without posting?",
  message: "What you wrote will be lost.",
  confirmLabel: "Leave",
  cancelLabel: "Keep writing",
};

export interface PostForm {
  draft: PostDraft;
  change: (values: Partial<PostDraft>) => void;
  changeMedia: (change: (before: Media[]) => Media[]) => void;
  /** Shown once someone tried to send it, and gone as soon as each is put right. */
  errors: MissingInPost;
  /** Asks first when something was written. */
  leave: () => Promise<void>;
  send: () => Promise<void>;
}

/** The new post, on its own page or in a dialog. `onDone` is given what was posted, or null. */
export function usePostDraft(type: PostType, onDone: (id: string | null) => void): PostForm {
  const me = useMe();
  const client = useQueryClient();
  const [start] = useState(() => newPostDraft(type));
  const [draft, setDraft] = useState(start);
  const [isTried, setIsTried] = useState(false);
  // Choosing another kind isn't writing yet.
  const isChanged = JSON.stringify({ ...draft, type }) !== JSON.stringify({ ...start, type });
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: isChanged, ...QUESTION });
  const missing = whatIsMissingInPost(draft);

  const send = async () => {
    const [first] = Object.values(missing);
    if (first) {
      setIsTried(true);
      toast.info(first);
      return;
    }
    try {
      await savePost(draft, me.id);
    } catch (error) {
      toast.error(
        error instanceof PartlySent
          ? "Only part of it was posted. Press Post again to add the rest."
          : `Not posted. ${toAppError(error).message}`,
      );
      return;
    }
    toast.success("Posted");
    allowLeaving();
    await client.invalidateQueries({ queryKey: postKeys.all });
    onDone(draft.id);
  };

  return {
    draft,
    change: (values) => setDraft((before) => ({ ...before, ...values })),
    changeMedia: (change) => setDraft((before) => ({ ...before, media: change(before.media) })),
    errors: isTried ? missing : {},
    leave: async () => {
      if (isChanged && !(await confirm({ ...QUESTION, destructive: true }))) return;
      allowLeaving();
      onDone(null);
    },
    send,
  };
}
