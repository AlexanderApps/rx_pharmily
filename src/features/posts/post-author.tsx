import { View } from "react-native";
import { Avatar } from "@/shared/ui/avatar";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import type { Post } from "./api";

/** Who wrote it, what they are and when. */
export function PostAuthor({ post, size = 36, isHeading = false }: { post: Post; size?: 36 | 44; isHeading?: boolean }) {
  return (
    <View className="flex-row items-center gap-2.5">
      <Avatar name={post.author} color={post.color} imageUrl={post.imageUrl} size={size} />
      <View className="min-w-0 flex-1">
        <Text kind="strong" numberOfLines={1} {...(isHeading ? { role: "heading", "aria-level": 2 } : null)}>
          {post.author}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={isHeading ? 2 : 1}>
          {[post.profession, timeAgoInText(post.createdAt)].filter(Boolean).join(" · ")}
        </Text>
      </View>
      {post.isTakenDown ? <Tag label="Taken down" tone="red" icon="eye-off-outline" /> : null}
    </View>
  );
}
