import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { addComment, adKeys, MOST_COMMENTS, useComments, type Ad } from "./api";

/** What people wrote, newest first, and a field to add to it while the ad is live. */
export function Comments({ ad }: { ad: Ad }) {
  const comments = useComments(ad.id);
  const count = ad.comments;
  return (
    <View className="gap-3.5">
      <Text kind="strong" role="heading" aria-level={3}>
        {count ? `Comments (${count})` : "Comments"}
      </Text>
      {comments.error && !comments.data ? (
        <Banner
          tone="red"
          icon="alert-circle-outline"
          title="The comments didn't load."
          action={{ label: "Try again", onPress: () => void comments.refetch() }}
        />
      ) : null}
      {comments.data?.map(({ id, name, color, imageUrl, text, createdAt }) => (
        <View key={id} className="flex-row gap-2.5">
          <Avatar name={name} color={color} imageUrl={imageUrl} />
          <View className="min-w-0 flex-1">
            <Text kind="help" tone="faint">
              <Text kind="help" className="font-semibold">
                {name}
              </Text>
              {` ${timeAgoInText(createdAt)}`}
            </Text>
            <Text tone="quiet" selectable>
              {text}
            </Text>
          </View>
        </View>
      ))}
      {count > MOST_COMMENTS ? (
        <Text kind="help" tone="faint">
          These are the last {MOST_COMMENTS}.
        </Text>
      ) : null}
      {comments.data && !comments.data.length ? <Text tone="faint">No comments yet.</Text> : null}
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
        maxLength={1000}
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
