import { Pressable } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import type { Post } from "./api";
import { useReactions } from "./use-reactions";

export function LikeButton({ post }: { post: Post }) {
  const { isLocked, like } = useReactions(post);
  const { isLiked, likes } = post;
  return (
    <Pressable
      role="button"
      aria-label={`Like, ${likes}`}
      aria-pressed={isLiked}
      aria-disabled={isLocked}
      disabled={isLocked}
      onPress={like}
      className={FOOT_BUTTON}
    >
      <Icon name={isLiked ? "heart" : "heart-outline"} size={20} tone={isLiked ? "red" : "quiet"} />
      <Text kind="label" tone={isLiked ? "red" : "quiet"} className="font-semibold tabular-nums">
        {likes}
      </Text>
    </Pressable>
  );
}

/** Under a post: liking it and its comments. */
export const FOOT_BUTTON =
  "min-h-11 min-w-11 flex-row items-center gap-1.5 rounded-full px-3 hover:bg-sunken active:bg-press web:md:min-h-8 web:md:rounded-lg web:md:px-2.5";
