import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { can, useMe } from "@/features/auth/me";
import type { Comment } from "@/features/comments/comment";
import { CommentList } from "@/features/comments/comment-list";
import { MediaView } from "@/features/media/media-view";
import { isGone, toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { PanelView } from "@/shared/layout/browse-and-panel";
import { OnPhone } from "@/shared/layout/on-size";
import type { PageAction } from "@/shared/layout/page-info";
import { Banner } from "@/shared/ui/banner";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { shareText } from "@/shared/utils/share-text";
import { deletePost, deletePostComment, postKeys, refreshPost, usePost, usePostComments, type Post } from "./api";
import { CommentBar } from "./comment-bar";
import { LikeButton } from "./like-button";
import { NewsView } from "./news-view";
import { PollView } from "./poll-view";
import { PostAuthor } from "./post-author";

/** The open post with what people say about it. */
export function usePostPanel(id: string | undefined): PanelView | null {
  const me = useMe();
  const client = useQueryClient();
  const post = usePost(id ?? "", me.id);
  const comments = usePostComments(id ?? "");
  const [sent, setSent] = useState(0);
  if (!id) return null;

  if (!post.data || isGone(post.error)) {
    const problem = post.error && toAppError(post.error);
    return {
      id,
      code: "",
      title: "Post",
      actions: [],
      body: !problem ? (
        <RecordSkeleton />
      ) : problem.kind === "not-found" ? (
        <StateView icon="file-search-outline" title="This post isn't here any more" text="It was deleted, or an admin took it down." />
      ) : (
        <ErrorView error={problem} onRetry={() => void post.refetch()} />
      ),
    };
  }

  const { data } = post;
  const isOwn = data.authorId === me.id;

  const removeComment = async (comment: Comment) => {
    const isSure = await confirm({
      title: "Delete your comment?",
      message: "It can't be brought back.",
      confirmLabel: "Delete",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await deletePostComment(comment.id);
    } catch (error) {
      toast.error(`Not deleted. ${toAppError(error).message}`);
      return;
    }
    toast.success("Comment deleted");
    await Promise.all([client.invalidateQueries({ queryKey: postKeys.comments(id) }), refreshPost(client, id, me.id)]);
  };

  const remove: PageAction = {
    label: "Delete post",
    icon: "trash-can-outline",
    kind: "menu",
    isDanger: true,
    onPress: async () => {
      const isSure = await confirm({
        title: "Delete this post?",
        message: "Its comments go with it, and it can't be brought back.",
        confirmLabel: "Delete",
        cancelLabel: "Keep it",
        destructive: true,
      });
      if (!isSure) return;
      try {
        await deletePost(id, me.id);
      } catch (error) {
        toast.error(`Not deleted. ${toAppError(error).message}`);
        return;
      }
      toast.success("Post deleted");
      router.replace("/community?view=mine" as Href);
      await client.invalidateQueries({ queryKey: postKeys.lists() });
    },
  };

  return {
    id,
    code: "Post",
    title: `Post by ${data.author}`,
    isTitleInBody: true,
    head: <PostAuthor post={data} isHeading isLink />,
    followKey: sent,
    actions: [share(data), ...(isOwn ? [remove] : [])],
    foot:
      can(me, "posts.comment") && !data.isTakenDown ? (
        <CommentBar key={id} postId={id} onSent={() => setSent((times) => times + 1)} />
      ) : undefined,
    body: (
      <>
        <OnPhone>
          <PostAuthor post={data} size={44} isLink />
        </OnPhone>
        {data.isTakenDown ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title="An admin took this post down"
            text="Only you still see it. Contact support to ask why."
            isTall
          />
        ) : null}
        {data.text ? <Text selectable>{data.text}</Text> : null}
        <MediaView key={id} media={data.media} title={`Photos by ${data.author}`} />
        {data.poll ? <PollView post={data} poll={data.poll} /> : null}
        {data.news ? <NewsView news={data.news} /> : null}
        <View className="-my-1.5 -ml-3 flex-row web:md:-ml-2.5">
          <LikeButton post={data} />
        </View>
        <CommentList
          count={data.comments}
          comments={comments.data}
          hasFailed={!!comments.error}
          onRetry={() => void comments.refetch()}
          own={{ userId: me.id, onRemove: removeComment }}
        />
      </>
    ),
  };
}

const share = (post: Post): PageAction => ({
  label: "Share",
  icon: "share-outline",
  kind: "menu",
  onPress: () =>
    shareText(post.poll?.question ?? post.news?.title ?? `A post by ${post.author}`, [
      ...(post.text ? [post.text] : []),
      ...(post.news?.url ? [post.news.url] : []),
    ]),
});
