import { View } from "react-native";
import { PersonLink } from "@/features/people/person-link";
import { professionName } from "@/features/profile/words";
import { Avatar } from "@/shared/ui/avatar";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import type { Post } from "./api";

interface PostAuthorProps {
  post: Post;
  size?: 36 | 44;
  isHeading?: boolean;
  isLink?: boolean;
}

/** Who wrote it, what they are and when. In the open post it leads to their profile; in a list it is part of the post's own link. */
export function PostAuthor({ post, size = 36, isHeading = false, isLink = false }: PostAuthorProps) {
  const picture = <Avatar name={post.author} color={post.color} imageUrl={post.imageUrl} size={size} />;
  return (
    <View className="flex-row items-center gap-2.5">
      {isLink ? (
        <PersonLink id={post.authorId} name={post.author} className="!rounded-full">
          {picture}
        </PersonLink>
      ) : (
        picture
      )}
      <View className="min-w-0 flex-1">
        <Text kind="strong" numberOfLines={1} {...(isHeading ? { role: "heading", "aria-level": 2 } : null)}>
          {post.author}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={isHeading ? 2 : 1}>
          {[professionName(post.profession), timeAgoInText(post.createdAt)].filter(Boolean).join(" · ")}
        </Text>
      </View>
      {post.isTakenDown ? <Tag label="Taken down" tone="red" icon="eye-off-outline" /> : null}
    </View>
  );
}
