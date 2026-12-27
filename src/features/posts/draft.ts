import type { Media } from "@/features/media/media";
import { newId } from "@/shared/utils/new-id";
import { websiteOf } from "@/shared/utils/website";
import type { PostType } from "./types/posts.types";

/** A post while it is being written. What was filled in for another kind stays until it is sent. */
export interface PostDraft {
  id: string;
  type: PostType;
  text: string;
  media: Media[];
  pollId: string;
  question: string;
  choices: { id: string; label: string }[];
  /** How long people can vote. Null when it has no end. */
  days: number | null;
  newsId: string;
  link: string;
  title: string;
  summary: string;
  imageUrl: string | null;
}

export const LONGEST_POST = 1000;
export const FEWEST_CHOICES = 2;
export const MOST_CHOICES = 6;

export const newChoice = () => ({ id: newId(), label: "" });

export const newPostDraft = (type: PostType): PostDraft => ({
  id: newId(),
  type,
  text: "",
  media: [],
  pollId: newId(),
  question: "",
  choices: [newChoice(), newChoice()],
  days: 3,
  newsId: newId(),
  link: "",
  title: "",
  summary: "",
  imageUrl: null,
});

export const filledChoices = ({ choices }: Pick<PostDraft, "choices">) =>
  choices.map(({ id, label }) => ({ id, label: label.trim() })).filter(({ label }) => label);

/** Counted from the moment it is sent. */
export const closingTime = ({ days }: Pick<PostDraft, "days">, now = Date.now()): string | null =>
  days ? new Date(now + days * 86_400_000).toISOString() : null;

export type PostField = "text" | "question" | "choices" | "link" | "title" | "summary";
export type MissingInPost = Partial<Record<PostField, string>>;

/** What has to be put right before it can be sent. Empty when it is ready. */
export function whatIsMissingInPost(draft: PostDraft): MissingInPost {
  const missing: MissingInPost = {};
  if (draft.type === "text" && !draft.text.trim() && !draft.media.length) missing.text = "Write something, or add a photo.";
  if (draft.type === "poll") {
    const labels = filledChoices(draft).map(({ label }) => label.toLowerCase());
    if (!draft.question.trim()) missing.question = "Ask a question.";
    if (labels.length < FEWEST_CHOICES) missing.choices = "Give at least two choices.";
    else if (new Set(labels).size < labels.length) missing.choices = "Two choices are the same.";
  }
  if (draft.type === "news") {
    if (!websiteOf(draft.link)) missing.link = draft.link.trim() ? "Check the address, such as example.com/article." : "Add the link.";
    if (!draft.title.trim()) missing.title = "Give it a title.";
    if (!draft.summary.trim()) missing.summary = "Say in short what it says.";
  }
  return missing;
}
