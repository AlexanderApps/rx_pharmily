import type { Href } from "expo-router";
import type { IconName } from "@/shared/ui/icon";
import type { PostType } from "./types/posts.types";

export const POST_KINDS: { type: PostType; label: string; plural: string; icon: IconName }[] = [
  { type: "text", label: "Post", plural: "Posts", icon: "text-box-outline" },
  { type: "poll", label: "Poll", plural: "Polls", icon: "poll" },
  { type: "news", label: "News", plural: "News", icon: "newspaper-variant-outline" },
];

export const toPostType = (value: string | undefined): PostType =>
  POST_KINDS.find(({ type }) => type === value)?.type ?? "text";

export const newPostHref = (type: PostType) => `/community/new?type=${type}` as Href;
