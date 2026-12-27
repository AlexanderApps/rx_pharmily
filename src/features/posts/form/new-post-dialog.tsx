import { router } from "expo-router";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import type { PostType } from "../types/posts.types";
import { PostFields } from "./post-fields";
import { usePostDraft } from "./use-post-draft";

/** On a PC, over the feed. The new post opens beside it afterwards. */
export function NewPostDialog({ type }: { type: PostType }) {
  const form = usePostDraft(type, (id) => router.setParams(id ? { new: undefined, id } : { new: undefined }));
  return (
    <Sheet
      title="New post"
      isOpen
      isWide
      onClose={() => void form.leave()}
      footer={
        <>
          <Text kind="help" tone="faint" className="my-auto mr-auto shrink">
            Verified people see it at once.
          </Text>
          <Button kind="outline" label="Cancel" onPress={() => void form.leave()} />
          <Button label="Post" busyLabel="Posting" onPress={form.send} />
        </>
      }
    >
      <View className="gap-3.5 px-5 pb-1 pt-1">
        <PostFields form={form} />
      </View>
    </Sheet>
  );
}
