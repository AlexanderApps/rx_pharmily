import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { LONGEST_COMMENT } from "@/features/comments/comment";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { IconButton } from "@/shared/ui/icon-button";
import { TextField } from "@/shared/ui/text-field";
import { usePress } from "@/shared/ui/use-press";
import { newId } from "@/shared/utils/new-id";
import { addPostComment, postKeys, refreshPost } from "./api";

/** Always in view under an open post. Enter sends it too. */
export function CommentBar({ postId, onSent }: { postId: string; onSent: () => void }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  // The same id until it has arrived, so a second try can't post it twice.
  const [draft, setDraft] = useState(() => ({ id: newId(), text: "" }));

  const send = async () => {
    if (!draft.text.trim()) return;
    try {
      await addPostComment(draft.id, postId, userId, draft.text);
    } catch (error) {
      toast.error(`Not sent. ${toAppError(error).message}`);
      return;
    }
    setDraft({ id: newId(), text: "" });
    await Promise.all([
      client.invalidateQueries({ queryKey: postKeys.comments(postId) }),
      refreshPost(client, postId, userId),
    ]);
    onSent();
  };
  const { isRunning, press } = usePress(send);

  return (
    <View className="flex-row items-start gap-2">
      <View className="min-w-0 flex-1">
        <TextField
          label="Write a comment"
          isLabelHidden
          placeholder="Write a comment"
          value={draft.text}
          onChange={(text) => setDraft((before) => ({ ...before, text }))}
          maxLength={LONGEST_COMMENT}
          returnKeyType="send"
          onSubmitEditing={press}
          isOptional
        />
      </View>
      <IconButton icon="send" label="Send comment" isMain isDisabled={isRunning || !draft.text.trim()} onPress={press} />
    </View>
  );
}
