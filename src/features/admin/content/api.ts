import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { titleOf as donationTitleOf } from "@/features/donations/api";
import { MEDIA_COLUMNS, toMedia, type Media, type MediaRow } from "@/features/media/media";
import { AppError } from "@/lib/app-error";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { StatusWord } from "@/shared/ui/status-words";
import { formatCurrency } from "@/shared/utils/format";
import { searchPattern, titleOf } from "@/shared/utils/search-text";

/** Named as on the server. */
export type ContentType = "post" | "rxrfq" | "mediscope_request" | "donation" | "job";
export type ReplyType = "comment" | "rxrfq_response" | "mediscope_response" | "donation_response" | "job_application";

export type Shown = "shown" | "hidden" | "removed";

export const SHOWN_WORDS: Record<Shown, StatusWord> = {
  shown: { label: "Shown", tone: "green", icon: "eye-outline" },
  hidden: { label: "Hidden", tone: "amber", icon: "eye-off-outline" },
  removed: { label: "Removed", tone: "red", icon: "trash-can-outline" },
};

interface ReplyRow {
  id: string;
  is_removed?: boolean;
  removed_reason?: string | null;
  person: { full_name: string } | null;
  from?: { name: string } | null;
  text?: string | null;
  status?: string;
  deleted_at?: string | null;
  deleted_by?: string | null;
  author_id?: string;
  amount?: number | string;
  currency?: string;
  is_chosen?: boolean;
}

/** What others wrote or sent under it. */
interface Replies {
  type: ReplyType;
  title: string;
  /** One of them, inside a sentence: "comment". */
  one: string;
  table: string;
  /** The column that says what it is under. */
  under: string;
  columns: string;
  orderBy: string;
  /** Of one that was awarded, approved or hired. It stays. */
  chosen?: string;
}

interface Kind {
  /** Over the tab. */
  tab: string;
  /** One of them: "Post". */
  one: string;
  table: string;
  /** Where others see it. */
  page: string;
  columns: string;
  replies: Replies;
}

const FACILITY = "from:facilities!facility_id(name), person:profiles!created_by(id, full_name)";
const REMOVED = "is_removed, removed_reason, created_at";
const SENT = "is_removed, removed_reason";

export const KINDS: Record<ContentType, Kind> = {
  post: {
    tab: "Posts",
    one: "Post",
    table: "posts",
    page: "/community/record",
    columns: "id, text, status, deleted_at, deleted_by, comment_count, created_at, poll:polls(question), news:news_articles(title), person:profiles!author_id(id, full_name)",
    replies: {
      type: "comment",
      title: "Comments",
      one: "comment",
      table: "comments",
      under: "post_id",
      columns: "id, text, status, deleted_at, deleted_by, author_id, person:profiles!author_id(full_name)",
      orderBy: "created_at",
    },
  },
  rxrfq: {
    tab: "RxRFQs",
    one: "RxRFQ",
    table: "rxrfqs",
    page: "/rfqs/record",
    columns: `id, code, description, comment, ${REMOVED}, ${FACILITY}`,
    replies: {
      type: "rxrfq_response",
      title: "Quotes",
      one: "quote",
      table: "rxrfq_responses",
      under: "rxrfq_id",
      columns: `id, status, text:vendor_comment, amount:grand_total, currency, ${SENT}, from:facilities!vendor_facility_id(name), person:profiles!created_by(full_name)`,
      orderBy: "created_at",
      chosen: "accepted",
    },
  },
  mediscope_request: {
    tab: "MediScope",
    one: "MediScope search",
    table: "mediscope_requests",
    page: "/mediscope/record",
    columns: `id, code, product, comment, fulfilled_response_id, ${REMOVED}, ${FACILITY}`,
    replies: {
      type: "mediscope_response",
      title: "Answers",
      one: "answer",
      table: "mediscope_responses",
      under: "request_id",
      columns: `id, text:comment, amount:cost, currency, ${SENT}, from:facilities!vendor_facility_id(name), person:profiles!created_by(full_name)`,
      orderBy: "created_at",
    },
  },
  donation: {
    tab: "Donations",
    one: "Donation",
    table: "donations",
    page: "/donations/record",
    columns: `id, code, comment, ${REMOVED}, items:donation_items(product), ${FACILITY}`,
    replies: {
      type: "donation_response",
      title: "Claims",
      one: "claim",
      table: "donation_responses",
      under: "donation_id",
      columns: `id, status, text:comment, ${SENT}, from:facilities!responder_facility_id(name), person:profiles!created_by(full_name)`,
      orderBy: "created_at",
      chosen: "approved",
    },
  },
  job: {
    tab: "RxJobs",
    one: "Job",
    table: "jobs",
    page: "/jobs/record",
    columns: `id, title, company_name, location, description, ${REMOVED}, from:facilities!facility_id(name), person:profiles!posted_by(id, full_name)`,
    replies: {
      type: "job_application",
      title: "Applications",
      one: "application",
      table: "job_applications",
      under: "job_id",
      columns: `id, status, text:cover_note, ${SENT}, person:profiles!applicant_id(full_name)`,
      orderBy: "applied_at",
      chosen: "hired",
    },
  },
};

export const CONTENT_TYPES = Object.keys(KINDS) as ContentType[];
export const contentType = (value: string | undefined) => CONTENT_TYPES.find((type) => type === value);

/** A post or listing, whatever became of it. */
export interface ContentItem {
  type: ContentType;
  id: string;
  title: string;
  /** "2 comments", "RFQ-0240" */
  note: string;
  text: string;
  /** The facility, or the person who wrote it. */
  from: string;
  personId: string;
  person: string;
  shown: Shown;
  reason: string | null;
  createdAt: string;
  commentCount: number;
}

interface Row {
  id: string;
  created_at: string;
  person: { id: string; full_name: string } | null;
  from?: { name: string } | null;
  text?: string | null;
  status?: string;
  deleted_at?: string | null;
  deleted_by?: string | null;
  comment_count?: number;
  poll?: { question: string } | { question: string }[] | null;
  news?: { title: string } | { title: string }[] | null;
  code?: string;
  description?: string | null;
  comment?: string | null;
  product?: string;
  items?: { product: string }[];
  fulfilled_response_id?: string | null;
  title?: string;
  company_name?: string | null;
  location?: string | null;
  is_removed?: boolean | null;
  removed_reason?: string | null;
}

const only = <T>(value: T | T[] | null | undefined): T | undefined => (Array.isArray(value) ? value[0] : (value ?? undefined));

function wordsOf(type: ContentType, row: Row): Pick<ContentItem, "title" | "note" | "text"> {
  const code = row.code ?? "";
  if (type === "post") {
    const text = row.text?.trim() || only(row.poll)?.question || only(row.news)?.title || "";
    const count = row.comment_count ?? 0;
    return { title: titleOf(text, "Photos only"), note: count ? `${count} ${count === 1 ? "comment" : "comments"}` : "No comments", text };
  }
  if (type === "rxrfq") return { title: titleOf(row.description ?? null, code), note: code, text: [row.description, row.comment].filter(Boolean).join("\n\n") };
  if (type === "mediscope_request") return { title: row.product ?? code, note: code, text: row.comment?.trim() ?? "" };
  if (type === "donation") return { title: donationTitleOf((row.items ?? []).map(({ product }) => product), code), note: code, text: row.comment?.trim() ?? "" };
  return { title: row.title ?? "Job", note: row.location ?? "", text: row.description?.trim() ?? "" };
}

export const toContentItem = (type: ContentType, row: Row): ContentItem => ({
  type,
  id: row.id,
  ...wordsOf(type, row),
  from: row.from?.name ?? (type === "job" ? row.company_name : null) ?? row.person?.full_name ?? "Someone",
  personId: row.person?.id ?? "",
  person: row.person?.full_name ?? "Someone",
  shown: row.deleted_at || row.is_removed ? "removed" : row.status === "suspended" ? "hidden" : "shown",
  reason: row.removed_reason ?? null,
  createdAt: row.created_at,
  commentCount: row.comment_count ?? 0,
});

export const contentKeys = {
  list: (type: ContentType, search: string, shown: Shown | null) => ["admin", "content", "list", type, search, shown],
  one: (type: ContentType, id: string) => ["admin", "content", "one", type, id],
};

const TEXT_COLUMNS: Record<ContentType, string[]> = {
  post: ["text"],
  rxrfq: ["code", "description"],
  mediscope_request: ["code", "product"],
  donation: ["code", "comment"],
  job: ["title", "company_name"],
};

const MOST_NAMES = 50;

/** Looks in the words, the code, and the name of whoever posted it. Names are in other tables, so those go first. */
async function searchOf(type: ContentType, text: string, signal: AbortSignal): Promise<string | null> {
  const pattern = searchPattern(text);
  if (!pattern) return null;
  const isPost = type === "post";
  const table = isPost ? "profiles" : "facilities";
  const owners = await run<{ id: string }[]>(
    "whoever posted it",
    supabase.from(table).select("id").ilike(isPost ? "full_name" : "name", pattern).limit(MOST_NAMES).abortSignal(signal),
  );
  return [
    ...TEXT_COLUMNS[type].map((column) => `${column}.ilike."${pattern}"`),
    ...(owners.length ? [`${isPost ? "author_id" : "facility_id"}.in.(${owners.map(({ id }) => id).join(",")})`] : []),
  ].join(",");
}

export async function fetchContent(
  type: ContentType,
  text: string,
  shown: Shown | null,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<ContentItem>> {
  const words = await searchOf(type, text, signal);
  let query = supabase.from(KINDS[type].table).select(KINDS[type].columns);
  if (type === "post") {
    if (shown === "removed") query = query.not("deleted_at", "is", null);
    else if (shown) query = query.is("deleted_at", null).eq("status", shown === "hidden" ? "suspended" : "active");
  } else {
    query = query.is("deleted_at", null);
    if (shown) query = query.eq("is_removed", shown === "removed");
    // Nobody but its writer ever saw a draft.
    if (type === "rxrfq" || type === "mediscope_request") query = query.neq("status", "draft");
  }
  if (words) query = query.or(words);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<Row[]>(
    KINDS[type].table,
    query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE + 1)
      .abortSignal(signal)
      .overrideTypes<Row[], { merge: false }>(),
  );
  const { items, next } = toPage(rows, (row) => ({ row, item: toContentItem(type, row) }));
  // What someone deleted themselves isn't for an admin to bring back.
  return { items: items.filter(({ row }) => !isOwnDeletion(row)).map(({ item }) => item), next };
}

const isOwnDeletion = (row: Row) => !!row.deleted_at && row.deleted_by === row.person?.id;

export interface ContentReply {
  id: string;
  name: string;
  /** Empty when nothing was written with it. */
  text: string;
  shown: Shown;
  isChosen: boolean;
}

export const toReply = (row: ReplyRow, { chosen }: Pick<Replies, "chosen">, chosenId?: string | null): ContentReply => ({
  id: row.id,
  name: row.from?.name ?? row.person?.full_name ?? "Someone",
  text: [row.amount === undefined ? "" : formatCurrency(Number(row.amount), row.currency ?? "GHS"), row.text?.trim()].filter(Boolean).join(". "),
  shown: row.deleted_at || row.is_removed ? "removed" : row.status === "suspended" ? "hidden" : "shown",
  isChosen: (!!chosen && row.status === chosen) || row.id === chosenId,
});

export interface ContentCase extends ContentItem {
  media: Media[];
  replies: ContentReply[];
  /** The last thing an admin did with it. */
  last: { action: "hidden" | "removed" | "restored"; reason: string | null; by: string; at: string } | null;
  /** How many others this person posted, of the same kind. */
  otherCount: number;
}

const MOST_REPLIES = 50;

export const useContentCase = (type: ContentType, id: string | undefined) =>
  useQuery({
    queryKey: contentKeys.one(type, id ?? ""),
    queryFn: async ({ signal }): Promise<ContentCase> => {
      const isPost = type === "post";
      type ActionRow = { action_type: "hidden" | "removed" | "restored"; reason: string | null; created_at: string; actor: { full_name: string } | null };
      const { replies } = KINDS[type];
      let sent = supabase.from(replies.table).select(replies.columns).eq(replies.under, id ?? "");
      // Nobody but its writer ever saw a draft.
      if (type === "rxrfq") sent = sent.not("submitted_at", "is", null);
      const [row, actions, sentRows, media] = await Promise.all([
        run<Row | null>(
          KINDS[type].one,
          supabase.from(KINDS[type].table).select(KINDS[type].columns).eq("id", id ?? "").abortSignal(signal).maybeSingle().overrideTypes<Row, { merge: false }>(),
        ),
        run<ActionRow[]>(
          "what admins did",
          supabase
            .from("content_moderation_actions")
            .select("action_type, reason, created_at, actor:profiles!actor_id(full_name)")
            .eq("content_type", type)
            .eq("content_id", id ?? "")
            .order("created_at", { ascending: false })
            .limit(1)
            .abortSignal(signal)
            .overrideTypes<ActionRow[], { merge: false }>(),
        ),
        run<ReplyRow[]>(
          replies.table,
          sent.order(replies.orderBy, { ascending: false }).limit(MOST_REPLIES).abortSignal(signal).overrideTypes<ReplyRow[], { merge: false }>(),
        ),
        isPost
          ? run<MediaRow[]>(
              "photos",
              supabase.from("post_media").select(MEDIA_COLUMNS).eq("post_id", id ?? "").abortSignal(signal).overrideTypes<MediaRow[], { merge: false }>(),
            )
          : Promise.resolve([]),
      ]);
      if (!row || isOwnDeletion(row)) throw new AppError("not-found", `${type}: not here any more`);
      const item = toContentItem(type, row);
      const [last] = actions;
      const owner = isPost ? "author_id" : type === "job" ? "posted_by" : "created_by";
      const all = await runCount(
        "others by this person",
        supabase.from(KINDS[type].table).select("id", { count: "exact", head: true }).eq(owner, item.personId).is("deleted_at", null).abortSignal(signal),
      );
      return {
        ...item,
        media: toMedia(media),
        replies: sentRows
          .filter((one) => !(one.deleted_at && one.deleted_by === one.author_id))
          .map((one) => toReply(one, replies, row.fulfilled_response_id)),
        last: last ? { action: last.action_type, reason: last.reason, by: last.actor?.full_name ?? "An admin", at: last.created_at } : null,
        otherCount: Math.max(0, all - (row.deleted_at ? 0 : 1)),
      };
    },
    enabled: !!id,
  });

export const moderate = (type: ContentType | "comment", id: string, action: "hide" | "remove" | "show", reason?: string) =>
  run(`${action} ${type}`, supabase.rpc("moderate_content", { p_type: type, p_id: id, p_action: action, p_reason: reason ?? null }));

/** One quote, answer, claim or application. */
export const moderateReply = (type: Exclude<ReplyType, "comment">, id: string, isRemoved: boolean, reason?: string) =>
  run(`${isRemoved ? "remove" : "show"} ${type}`, supabase.rpc("moderate_answer", { p_type: type, p_id: id, p_is_removed: isRemoved, p_reason: reason ?? null }));

export const contentPage = ({ type, id }: Pick<ContentItem, "type" | "id">) => `${KINDS[type].page}?id=${id}` as Href;
