import type { Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { can, useMe } from "@/features/auth/me";
import { fetchPosts, postKeys, type Post, type PostFilters } from "@/features/posts/api";
import { PollView } from "@/features/posts/poll-view";
import { PostAuthor } from "@/features/posts/post-author";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";

const COMMUNITY = "/community/record" as Href;
const MOST = 6;
/** The same as Community starts with, so opening that shows them at once. */
const EVERYTHING: PostFilters = { isMine: false, types: [], text: "" };

/** The newest posts, beside the marketplace on a PC. */
export function CommunityCard() {
  const me = useMe();
  const list = usePagedList(postKeys.list(me.id, EVERYTHING), (cursor, signal) => fetchPosts(me.id, EVERYTHING, cursor, signal));
  const posts = list.items.slice(0, MOST);
  return (
    <View
      role="complementary"
      aria-label="Community"
      className="w-[340px] shrink-0 overflow-hidden rounded-xl border border-line bg-surface 2xl:w-[400px]"
    >
      <View className="h-[50px] flex-row items-center justify-between px-[18px]">
        <Text kind="strong" role="heading" aria-level={2}>
          Community
        </Text>
        <TextLink label="See all" href={COMMUNITY} />
      </View>
      {can(me, "posts.create") ? (
        <View className="border-t border-line px-[18px] py-3.5">
          <Tappable
            href={"/community/record?new=text" as Href}
            className="h-[38px] justify-center rounded-lg border border-strong px-3"
            tapClassName="hover:bg-sunken"
          >
            <Text tone="faint">Share something with the community</Text>
          </Tappable>
        </View>
      ) : null}
      <ScrollView className="flex-1 border-t border-line">
        {posts.length ? (
          posts.map((post) => <PostRow key={post.id} post={post} />)
        ) : list.isLoading ? (
          <RowsSkeleton count={3} />
        ) : list.error ? (
          <ErrorView error={list.error} onRetry={list.refresh} />
        ) : (
          <StateView icon="account-group-outline" title="No posts yet" text="What professionals share shows here." />
        )}
      </ScrollView>
    </View>
  );
}

const some = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

function PostRow({ post }: { post: Post }) {
  const { id, text, news, poll, media, likes, comments } = post;
  const words = text || (news || poll ? "" : media[0]?.type === "video" ? "Shared a video" : "Shared photos");
  const href = `/community/record?id=${id}` as Href;
  return (
    <View className="gap-2.5 border-b border-line px-[18px] py-3.5">
      <Tappable
        href={href}
        className="-m-1 gap-2 rounded-lg p-1"
        tapClassName="active:opacity-70"
      >
        <PostAuthor post={post} />
        {words ? <Text numberOfLines={4}>{words}</Text> : null}
        {news ? (
          <Text kind="strong" numberOfLines={2}>
            {news.title}
          </Text>
        ) : null}
      </Tappable>
      {poll ? <PollView post={post} poll={poll} /> : null}
      <Text kind="help" tone="faint">
        {`${some(likes, "like")} · ${some(comments, "comment")}`}
      </Text>
    </View>
  );
}
