import { View } from "react-native";
import { PersonLink } from "@/features/people/person-link";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { IconButton } from "@/shared/ui/icon-button";
import { Text } from "@/shared/ui/text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { MOST_COMMENTS, type Comment } from "./comment";

interface CommentListProps {
  /** How many there are in all. */
  count: number;
  comments: Comment[] | undefined;
  hasFailed: boolean;
  onRetry: () => void;
  /** Their own can be taken back, where that is possible. */
  own?: { userId: string; onRemove: (comment: Comment) => unknown };
}

/** What people wrote under an ad or a post. */
export function CommentList({ count, comments, hasFailed, onRetry, own }: CommentListProps) {
  return (
    <>
      <Text kind="strong" role="heading" aria-level={3}>
        {count ? `Comments (${count})` : "Comments"}
      </Text>
      {hasFailed && !comments ? (
        <Banner
          tone="red"
          icon="alert-circle-outline"
          title="The comments didn't load."
          action={{ label: "Try again", onPress: onRetry }}
        />
      ) : null}
      {count > MOST_COMMENTS ? (
        <Text kind="help" tone="faint">
          These are the last {MOST_COMMENTS}.
        </Text>
      ) : null}
      {comments?.map((comment) => {
        const { id, authorId, name, color, imageUrl, text, createdAt } = comment;
        const isOwn = authorId === own?.userId;
        return (
          <View key={id} className="flex-row gap-2.5">
            <PersonLink id={authorId} name={isOwn ? "you" : name} className="self-start !rounded-full">
              <Avatar name={name} color={color} imageUrl={imageUrl} />
            </PersonLink>
            <View className="min-w-0 flex-1">
              <Text kind="help" tone="faint">
                <Text kind="help" className="font-semibold">
                  {isOwn ? "You" : name}
                </Text>
                {` ${timeAgoInText(createdAt)}`}
              </Text>
              <Text tone="quiet" selectable>
                {text}
              </Text>
            </View>
            {isOwn ? (
              <IconButton icon="trash-can-outline" label="Delete your comment" onPress={() => own?.onRemove(comment)} />
            ) : null}
          </View>
        );
      })}
      {comments && !comments.length ? <Text tone="faint">No comments yet.</Text> : null}
    </>
  );
}
