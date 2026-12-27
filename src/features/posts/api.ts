import { useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { COMMENT_COLUMNS, MOST_COMMENTS, toComment, type CommentRow } from "@/features/comments/comment";
import { inOrder, MEDIA_COLUMNS, toMedia, toMediaRows, type Media, type MediaRow } from "@/features/media/media";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow, PartlySent, replaceRows } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";
import { websiteOf } from "@/shared/utils/website";
import { closingTime, filledChoices, type PostDraft } from "./draft";
import type { PostStatus, PostType } from "./types/posts.types";

export interface Poll {
  id: string;
  question: string;
  closesAt: string | null;
  choices: { id: string; label: string; votes: number }[];
  /** What this person voted for. */
  mine: string | null;
}

export interface News {
  title: string;
  summary: string;
  imageUrl: string | null;
  url: string | null;
}

export interface Post {
  id: string;
  type: PostType;
  authorId: string;
  author: string;
  color: string | null;
  imageUrl: string | null;
  profession: string | null;
  text: string;
  media: Media[];
  poll: Poll | null;
  news: News | null;
  createdAt: string;
  likes: number;
  isLiked: boolean;
  comments: number;
  /** An admin hid it. Only its author still sees it. */
  isTakenDown: boolean;
}

// --- Reading ---------------------------------------------------------------------------

interface PollRow {
  id: string;
  question: string;
  closes_at: string | null;
  choices: { id: string; label: string; vote_count: number }[];
  mine: { option_id: string }[];
}

interface NewsRow {
  title: string;
  summary: string;
  image_url: string | null;
  source_url: string;
}

export interface PostRow {
  id: string;
  author_id: string;
  type: PostType;
  status: PostStatus;
  text: string;
  created_at: string;
  like_count: number;
  comment_count: number;
  author: {
    full_name: string;
    profession: string | null;
    avatar_color: string | null;
    avatar_url: string | null;
  } | null;
  media: MediaRow[];
  // One for each post, which the database gives alone or in a list.
  poll: PollRow | PollRow[] | null;
  news: NewsRow | NewsRow[] | null;
  my_likes: { user_id: string }[];
}

const COLUMNS = `id, author_id, type, status, text, created_at, like_count, comment_count, author:profiles!author_id(full_name, profession, avatar_color, avatar_url), media:post_media(${MEDIA_COLUMNS}), poll:polls(id, question, closes_at, choices:poll_options(id, label, vote_count), mine:poll_votes(option_id)), news:news_articles(title, summary, image_url, source_url), my_likes:post_likes(user_id)`;

const only = <T>(value: T | T[] | null): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

export function toPost(row: PostRow): Post {
  const poll = only(row.poll);
  const news = only(row.news);
  return {
    id: row.id,
    type: row.type,
    authorId: row.author_id,
    author: row.author?.full_name ?? "Person not available",
    color: row.author?.avatar_color ?? null,
    imageUrl: row.author?.avatar_url ?? null,
    profession: row.author?.profession ?? null,
    text: row.text.trim(),
    media: toMedia(row.media),
    poll: poll && {
      id: poll.id,
      question: poll.question,
      closesAt: poll.closes_at,
      choices: poll.choices
        .map((one) => ({ id: one.id, label: one.label, votes: one.vote_count }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      mine: poll.mine[0]?.option_id ?? null,
    },
    // The previous app took any text as the address. Only a real one is opened.
    news: news && { title: news.title, summary: news.summary, imageUrl: news.image_url, url: websiteOf(news.source_url) },
    createdAt: row.created_at,
    likes: row.like_count,
    isLiked: row.my_likes.length > 0,
    comments: row.comment_count,
    isTakenDown: row.status === "suspended",
  };
}

/** The posts, with this person's own like and vote and nobody else's. */
const selectPosts = (userId: string) =>
  supabase
    .from("posts")
    .select(COLUMNS)
    .is("deleted_at", null)
    .eq("my_likes.user_id", userId)
    .eq("poll.mine.user_id", userId);

export interface PostFilters {
  isMine: boolean;
  types: PostType[];
  text: string;
}

/** Looks at the text, the author, the question and the headline. Three of those are other tables, so they go first. */
async function find(pattern: string, signal: AbortSignal): Promise<string> {
  const [people, polls, news] = await Promise.all([
    run<{ id: string }[]>(
      "people found",
      supabase.from("profiles").select("id").ilike("full_name", pattern).limit(50).abortSignal(signal),
    ),
    run<{ post_id: string }[]>(
      "polls found",
      supabase.from("polls").select("post_id").ilike("question", pattern).limit(100).abortSignal(signal),
    ),
    run<{ post_id: string }[]>(
      "news found",
      supabase.from("news_articles").select("post_id").ilike("title", pattern).limit(100).abortSignal(signal),
    ),
  ]);
  const posts = [...polls, ...news].map((row) => row.post_id);
  return [
    `text.ilike."${pattern}"`,
    ...(people.length ? [`author_id.in.(${people.map((row) => row.id).join(",")})`] : []),
    ...(posts.length ? [`id.in.(${posts.join(",")})`] : []),
  ].join(",");
}

export async function fetchPosts(
  userId: string,
  { isMine, types, text }: PostFilters,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<Post>> {
  const pattern = searchPattern(text);
  const found = pattern && (await find(pattern, signal));
  let query = selectPosts(userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  query = isMine ? query.eq("author_id", userId) : query.eq("status", "active");
  if (types.length) query = query.in("type", types);
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<PostRow[]>("posts", query.abortSignal(signal).overrideTypes<PostRow[], { merge: false }>());
  return toPage(rows, toPost);
}

const fetchPost = async (id: string, userId: string, signal?: AbortSignal): Promise<Post> => {
  let query = selectPosts(userId).eq("id", id);
  if (signal) query = query.abortSignal(signal);
  return toPost(await run<PostRow>("one post", query.single().overrideTypes<PostRow, { merge: false }>()));
};

export const postKeys = {
  all: ["posts"] as const,
  lists: () => [...postKeys.all, "list"] as const,
  list: (userId: string, filters: PostFilters) => [...postKeys.lists(), userId, filters] as const,
  one: (id: string, userId: string) => [...postKeys.all, "one", id, userId] as const,
  comments: (id: string) => [...postKeys.all, "comments", id] as const,
};

type Lists = InfiniteData<Page<Post>>;

export function usePost(id: string, userId: string) {
  const client = useQueryClient();
  return useQuery<Post>({
    queryKey: postKeys.one(id, userId),
    queryFn: ({ signal }) => fetchPost(id, userId, signal),
    enabled: !!id,
    // The list has it whole, so it opens at once while it is looked up again.
    placeholderData: () =>
      client
        .getQueriesData<Lists>({ queryKey: postKeys.lists() })
        .flatMap(([, data]) => data?.pages ?? [])
        .flatMap((page) => page.items)
        .find((post) => post.id === id),
  });
}

/** The last ones, oldest first, as a conversation reads. */
export const usePostComments = (postId: string) =>
  useQuery({
    queryKey: postKeys.comments(postId),
    queryFn: async ({ signal }) => {
      const rows = await run<CommentRow[]>(
        "post comments",
        supabase
          .from("comments")
          .select(COMMENT_COLUMNS)
          .eq("post_id", postId)
          .eq("status", "active")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(MOST_COMMENTS)
          .abortSignal(signal)
          .overrideTypes<CommentRow[], { merge: false }>(),
      );
      return rows.map(toComment).reverse();
    },
    enabled: !!postId,
  });

// --- One post in every place it is shown -------------------------------------------------

/** Changes a post in all lists and where it is open. */
export function patchPost(client: QueryClient, id: string, change: (post: Post) => Post): void {
  const patch = (post: Post) => (post.id === id ? change(post) : post);
  client.setQueriesData<Lists>(
    { queryKey: postKeys.lists() },
    (data) => data && { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(patch) })) },
  );
  client.setQueriesData<Post>({ queryKey: [...postKeys.all, "one", id] }, (post) => post && patch(post));
}

/** Others like, vote and comment too, so afterwards the real numbers come from the server. */
export async function refreshPost(client: QueryClient, id: string, userId: string): Promise<void> {
  const post = await fetchPost(id, userId).catch(() => null);
  if (post) patchPost(client, id, () => post);
}

// --- Changing --------------------------------------------------------------------------

/** What is shown before the server has answered. */
export const afterLike = (post: Post): Post => ({
  ...post,
  isLiked: !post.isLiked,
  likes: Math.max(0, post.likes + (post.isLiked ? -1 : 1)),
});

export function afterVote(post: Post, choiceId: string): Post {
  const { poll } = post;
  if (!poll || poll.mine === choiceId) return post;
  return {
    ...post,
    poll: {
      ...poll,
      mine: choiceId,
      choices: poll.choices.map((one) => ({
        ...one,
        votes: Math.max(0, one.votes + Number(one.id === choiceId) - Number(one.id === poll.mine)),
      })),
    },
  };
}

/** The same again takes it back. */
export async function toggleLike(postId: string): Promise<void> {
  await run("like post", supabase.rpc("toggle_post_like", { p_post_id: postId }));
}

export async function vote(pollId: string, choiceId: string): Promise<void> {
  await run("vote", supabase.rpc("cast_poll_vote", { p_poll_id: pollId, p_option_id: choiceId }));
}

export async function addPostComment(id: string, postId: string, userId: string, text: string): Promise<void> {
  await addRow("comments", "comment on post", { id, post_id: postId, author_id: userId, text: text.trim() });
}

/** The database deletes nothing, without an error, when it isn't their own. */
export async function deletePostComment(id: string): Promise<void> {
  const rows = await run<{ id: string }[]>("delete comment", supabase.from("comments").delete().eq("id", id).select("id"));
  if (!rows.length) throw new AppError("not-allowed", "comment not deleted");
}

/** Hides it for everyone. An admin can bring it back. */
export async function deletePost(id: string, userId: string): Promise<void> {
  await changeRow("posts", "delete post", id, { deleted_at: new Date().toISOString(), deleted_by: userId });
}

/** The post goes first, because its photos, choices and article need it. */
export async function savePost(draft: PostDraft, userId: string): Promise<void> {
  const { id, type } = draft;
  await addRow("posts", "new post", { id, author_id: userId, type, text: draft.text.trim() });
  try {
    if (type === "text" && draft.media.length) {
      await replaceRows("post_media", "post_id", id, toMediaRows(draft.media).map((row) => ({ ...row, post_id: id })));
    }
    if (type === "poll") {
      const { pollId, question } = draft;
      await addRow("polls", "new poll", { id: pollId, post_id: id, question: question.trim(), closes_at: closingTime(draft) });
      const choices = filledChoices(draft);
      // They have no order of their own either.
      const ids = inOrder(choices.map((one) => one.id));
      await replaceRows("poll_options", "poll_id", pollId, choices.map(({ label }, index) => ({ id: ids[index], poll_id: pollId, label })));
    }
    if (type === "news") {
      await addRow("news_articles", "new article", {
        id: draft.newsId,
        post_id: id,
        title: draft.title.trim(),
        summary: draft.summary.trim(),
        image_url: draft.imageUrl,
        source_url: websiteOf(draft.link),
      });
    }
  } catch {
    throw new PartlySent();
  }
}
