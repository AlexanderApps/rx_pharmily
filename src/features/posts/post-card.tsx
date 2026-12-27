import type { Href } from "expo-router";
import { View } from "react-native";
import { MediaView } from "@/features/media/media-view";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import type { Post } from "./api";
import { FOOT_BUTTON, LikeButton } from "./like-button";
import { NewsView } from "./news-view";
import { PollView } from "./poll-view";
import { PostAuthor } from "./post-author";

interface PostCardProps {
  post: Post;
  href: Href;
  isSelected?: boolean;
}

/** One post in the feed. People can like, vote and look at photos without opening it. */
export function PostCard({ post, href, isSelected }: PostCardProps) {
  const { text, media, poll, news, comments } = post;
  const isVideo = media[0]?.type === "video";
  return (
    <Card isSelected={isSelected} className="gap-2.5 px-3.5 pb-1.5 pt-3.5 web:md:px-[18px] web:md:pb-2 web:md:pt-4">
      <Tappable
        href={href}
        isSelected={isSelected}
        className="-m-1 gap-2.5 rounded-lg p-1"
        tapClassName="active:opacity-70"
      >
        <PostAuthor post={post} />
        {text ? <Text numberOfLines={8}>{text}</Text> : null}
      </Tappable>
      {isVideo ? (
        // A player for every video in the list would load them all.
        <Tappable
          href={href}
          label="Watch the video"
          className="h-[150px] items-center justify-center gap-1 rounded-2xl bg-sunken web:md:rounded-xl"
          tapClassName="hover:bg-press active:bg-press"
        >
          <Icon name="play-circle-outline" size={44} />
          <Text kind="small" tone="quiet">
            Video
          </Text>
        </Tappable>
      ) : (
        <MediaView media={media} title={`Photos by ${post.author}`} />
      )}
      {poll ? <PollView post={post} poll={poll} /> : null}
      {news ? <NewsView news={news} /> : null}
      <View className="-ml-3 flex-row web:md:-ml-2.5">
        <LikeButton post={post} />
        <Tappable href={href} label={`Comments, ${comments}`} className={FOOT_BUTTON}>
          <Icon name="comment-outline" size={20} />
          <Text kind="label" tone="quiet" className="font-semibold tabular-nums">
            {comments}
          </Text>
        </Tappable>
      </View>
    </Card>
  );
}
