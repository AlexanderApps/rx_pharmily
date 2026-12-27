import { useMutation, useQueryClient } from "@tanstack/react-query";
import { can, useMe } from "@/features/auth/me";
import { toast } from "@/shared/hooks/use-toast";
import { afterLike, afterVote, patchPost, postKeys, refreshPost, toggleLike, vote, type Post } from "./api";

/** Liking and voting. Both show at once, everywhere the post is, and go back if they weren't saved. */
export function useReactions(post: Post) {
  const me = useMe();
  const client = useQueryClient();
  const { id, poll } = post;

  const react = useMutation({
    mutationFn: ({ choiceId }: { choiceId?: string }) => (choiceId && poll ? vote(poll.id, choiceId) : toggleLike(id)),
    onMutate: async ({ choiceId }) => {
      await client.cancelQueries({ queryKey: postKeys.lists() });
      await client.cancelQueries({ queryKey: postKeys.one(id, me.id) });
      patchPost(client, id, (now) => (choiceId ? afterVote(now, choiceId) : afterLike(now)));
    },
    onError: () => {
      patchPost(client, id, () => post);
      toast.error("That wasn't saved. Please try again.");
    },
    onSettled: () => refreshPost(client, id, me.id),
  });

  const isLocked = !can(me, "posts.react") || post.isTakenDown || react.isPending;
  return { isLocked, like: () => react.mutate({}), choose: (choiceId: string) => react.mutate({ choiceId }) };
}
