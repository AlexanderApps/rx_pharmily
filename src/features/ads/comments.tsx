import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { LONGEST_COMMENT } from "@/features/comments/comment";
import { CommentList } from "@/features/comments/comment-list";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { addComment, adKeys, useComments, type Ad } from "./api";

/** What people wrote, newest first, and a field to add to it while the ad is live. */
export function Comments({ ad }: { ad: Ad }) {
  const comments = useComments(ad.id);
  return (
    <View className="gap-3.5">
      <CommentList
        count={ad.comments}
        comments={comments.data}
        hasFailed={!!comments.error}
        onRetry={() => void comments.refetch()}
      />
      {ad.status === "approved" ? <NewComment key={ad.id} ad={ad} /> : null}
    </View>
  );
}

function NewComment({ ad }: { ad: Ad }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  // The same id until it has arrived, so a second try can't post it twice.
  const [draft, setDraft] = useState(() => ({ id: newId(), text: "" }));

  const send = async () => {
    try {
      await addComment(draft.id, ad.id, userId, draft.text);
    } catch (error) {
      const { kind, message } = toAppError(error);
      toast.error(`Not sent. ${kind === "not-allowed" ? "This ad isn't live any more." : message}`);
      return;
    }
    setDraft({ id: newId(), text: "" });
    await Promise.all([
      client.invalidateQueries({ queryKey: adKeys.comments(ad.id) }),
      client.invalidateQueries({ queryKey: adKeys.one(ad.id) }),
    ]);
  };

  return (
    <View className="gap-2">
      <TextField
        label="Write a comment"
        isLabelHidden
        placeholder="Write a comment"
        value={draft.text}
        onChange={(text) => setDraft((before) => ({ ...before, text }))}
        maxLength={LONGEST_COMMENT}
        isOptional
      />
      {draft.text.trim() ? (
        <View className="self-end">
          <Button kind="tint" label="Send" icon="send" busyLabel="Sending" onPress={send} />
        </View>
      ) : null}
    </View>
  );
}
