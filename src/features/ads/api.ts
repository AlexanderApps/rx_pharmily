import { useQuery } from "@tanstack/react-query";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow, PartlySent, replaceRows } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { softDeleteContent } from "@/lib/soft-delete";
import { supabase } from "@/lib/supabase";
import { newId } from "@/shared/utils/new-id";
import { searchPattern } from "@/shared/utils/search-text";
import type { TransactionStatus } from "@/features/payments/types/payments.types";
import { needsFda, websiteOf, type Draft } from "./draft";
import { FEATURED_DAYS, type Plan } from "./plans";
import type { AdCategory, AdMediaType, AdStatus, ReactionType, ShownAdStatus } from "./types/ads.types";

export interface Media {
  id: string;
  type: AdMediaType;
  url: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
}

/** One ad in a list. */
export interface AdListItem {
  id: string;
  title: string;
  category: AdCategory;
  advertiser: string;
  cover: Media | null;
  plan: Plan;
  isFeatured: boolean;
}

/** One of my own, with where it stands. */
export interface MyAd extends AdListItem {
  status: ShownAdStatus;
  /** What an admin wrote when they said no or took it down. */
  reason: string | null;
  createdAt: string;
  endsAt: string | null;
  likes: number;
  comments: number;
}

export interface Payment {
  status: TransactionStatus;
  reference: string;
  amount: number;
  currency: string;
}

export interface Ad extends MyAd {
  text: string;
  media: Media[];
  website: string | null;
  fdaNumber: string;
  advertiserId: string;
  advertiserColor: string | null;
  advertiserImage: string | null;
  profession: string | null;
  dislikes: number;
  /** Missing when the database doesn't show it: it is the advertiser's own. */
  payment: Payment | null;
}

export interface Comment {
  id: string;
  name: string;
  color: string | null;
  imageUrl: string | null;
  text: string;
  createdAt: string;
}

/** Nothing in the database ends an ad when its days are over, so the date decides. */
export function shownStatus(
  status: AdStatus,
  payment: TransactionStatus | undefined,
  endsAt: string | null,
  now = Date.now(),
): ShownAdStatus {
  if (status === "pending" && payment === "pending") return "unpaid";
  if (status === "pending" && payment === "cancelled") return "unpayable";
  const isOver = !!endsAt && new Date(endsAt).getTime() <= now;
  return isOver && (status === "approved" || status === "inactive") ? "ended" : status;
}

// --- Reading ---------------------------------------------------------------------------

interface MediaRow {
  id: string;
  type: AdMediaType;
  uri: string;
  size_bytes: number | string;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
}

interface PlanRow {
  plan_id: string;
  plan_name: string;
  plan_duration_days: number;
  plan_price: number | string;
}

interface ListRow extends PlanRow {
  id: string;
  title: string;
  category: AdCategory;
  created_at: string;
  advertiser: { full_name: string } | null;
  media: MediaRow[];
}

const MEDIA_COLUMNS = "id, type, uri, size_bytes, width, height, duration_ms";
const LIST_COLUMNS = `id, title, category, created_at, plan_id, plan_name, plan_duration_days, plan_price, media:ad_media(${MEDIA_COLUMNS})`;

/** The table has no order of its own, so saving gives them ids that go up. */
const toMedia = (rows: MediaRow[]): Media[] =>
  rows
    .map((row) => ({
      id: row.id,
      type: row.type,
      url: row.uri,
      sizeBytes: Number(row.size_bytes),
      width: row.width,
      height: row.height,
      durationMs: row.duration_ms,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

export const toListItem = (row: ListRow): AdListItem => ({
  id: row.id,
  title: row.title,
  category: row.category,
  advertiser: row.advertiser?.full_name ?? "Advertiser not available",
  cover: toMedia(row.media)[0] ?? null,
  plan: { id: row.plan_id, name: row.plan_name, days: row.plan_duration_days, price: Number(row.plan_price) },
  isFeatured: row.plan_duration_days >= FEATURED_DAYS,
});

// The cursor of the ads that aren't featured starts with this.
const OTHERS = "others:";

/** The live ads: the featured ones first, then the rest, each newest first. */
export async function fetchAds(
  text: string,
  categories: AdCategory[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<AdListItem>> {
  const pattern = searchPattern(text);
  const load = async (isFeatured: boolean, from: Cursor | null): Promise<Page<AdListItem>> => {
    let query = supabase
      .from("ads")
      .select(`${LIST_COLUMNS}, advertiser:profiles!advertiser_id(full_name)`)
      .eq("status", "approved")
      .is("deleted_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE + 1);
    query = isFeatured ? query.gte("plan_duration_days", FEATURED_DAYS) : query.lt("plan_duration_days", FEATURED_DAYS);
    if (categories.length) query = query.in("category", categories);
    if (pattern) query = query.or(`title.ilike."${pattern}",text.ilike."${pattern}"`);
    if (from) query = query.or(olderThan(from));
    const rows = await run<ListRow[]>("ads", query.abortSignal(signal).overrideTypes<ListRow[], { merge: false }>());
    return toPage(rows, toListItem);
  };
  const loadOthers = async (from: Cursor | null): Promise<Page<AdListItem>> => {
    const { items, next } = await load(false, from);
    return { items, next: next && { ...next, id: `${OTHERS}${next.id}` } };
  };

  if (cursor?.id.startsWith(OTHERS)) return loadOthers({ ...cursor, id: cursor.id.slice(OTHERS.length) });
  const featured = await load(true, cursor);
  if (featured.next) return featured;
  const others = await loadOthers(null);
  return { items: [...featured.items, ...others.items], next: others.next };
}

interface MyAdRow extends ListRow {
  status: AdStatus;
  status_reason: string | null;
  expires_at: string | null;
  like_count: number;
  comment_count: number;
  payment: { status: TransactionStatus } | null;
}

const MY_COLUMNS = `${LIST_COLUMNS}, status, status_reason, expires_at, like_count, comment_count`;

export const toMyAd = (row: MyAdRow): MyAd => ({
  ...toListItem(row),
  status: shownStatus(row.status, row.payment?.status, row.expires_at),
  reason: row.status_reason?.trim() || null,
  createdAt: row.created_at,
  endsAt: row.expires_at,
  likes: row.like_count,
  comments: row.comment_count,
});

/** The ones people can pick among their own ads. */
export type MyAdFilter = "all" | "unpaid" | "pending" | "approved" | "inactive" | "rejected" | "ended";

/** What this person posted, whatever became of it. */
export async function fetchMyAds(
  userId: string,
  text: string,
  filter: MyAdFilter,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<MyAd>> {
  const pattern = searchPattern(text);
  const isByPayment = filter === "unpaid" || filter === "pending";
  let query = supabase
    .from("ads")
    .select(`${MY_COLUMNS}, payment:payments!payment_id${isByPayment ? "!inner" : ""}(status)`)
    .eq("advertiser_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  const now = new Date().toISOString();
  if (isByPayment) query = query.eq("status", "pending").eq("payment.status", filter === "unpaid" ? "pending" : "paid");
  else if (filter === "ended") query = query.in("status", ["approved", "inactive"]).lte("expires_at", now);
  else if (filter === "rejected") query = query.eq("status", filter);
  else if (filter !== "all") query = query.eq("status", filter).gt("expires_at", now);
  if (pattern) query = query.or(`title.ilike."${pattern}",text.ilike."${pattern}"`);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<MyAdRow[]>("my ads", query.abortSignal(signal).overrideTypes<MyAdRow[], { merge: false }>());
  return toPage(rows, toMyAd);
}

interface AdRow extends Omit<MyAdRow, "advertiser" | "payment"> {
  text: string;
  link_url: string | null;
  fda_approval_id: string | null;
  advertiser_id: string;
  dislike_count: number;
  advertiser: {
    full_name: string;
    profession: string | null;
    avatar_color: string | null;
    avatar_url: string | null;
  } | null;
  payment: { status: TransactionStatus; reference: string; amount_due: number | string; currency: string } | null;
}

const AD_COLUMNS = `${MY_COLUMNS}, text, link_url, fda_approval_id, advertiser_id, dislike_count, advertiser:profiles!advertiser_id(full_name, profession, avatar_color, avatar_url), payment:payments!payment_id(status, reference, amount_due, currency)`;

export const toAd = (row: AdRow): Ad => ({
  ...toMyAd(row),
  text: row.text.trim(),
  media: toMedia(row.media),
  // The previous app took any text here. Only a real address is opened.
  website: websiteOf(row.link_url ?? ""),
  fdaNumber: row.fda_approval_id?.trim() ?? "",
  advertiserId: row.advertiser_id,
  advertiserColor: row.advertiser?.avatar_color ?? null,
  advertiserImage: row.advertiser?.avatar_url ?? null,
  profession: row.advertiser?.profession ?? null,
  dislikes: row.dislike_count,
  payment: row.payment
    ? {
        status: row.payment.status,
        reference: row.payment.reference,
        amount: Number(row.payment.amount_due),
        currency: row.payment.currency,
      }
    : null,
});

interface CommentRow {
  id: string;
  text: string;
  created_at: string;
  author: { full_name: string; avatar_color: string | null; avatar_url: string | null } | null;
}

export const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  name: row.author?.full_name ?? "Person not available",
  color: row.author?.avatar_color ?? null,
  imageUrl: row.author?.avatar_url ?? null,
  text: row.text.trim(),
  createdAt: row.created_at,
});

/** Only the last ones are loaded. The ad itself says how many there are. */
export const MOST_COMMENTS = 50;

export const adKeys = {
  all: ["ads"] as const,
  browse: (text: string, categories: string[]) => [...adKeys.all, "browse", text, categories] as const,
  mine: (userId: string, text: string, filter: MyAdFilter) => [...adKeys.all, "mine", userId, text, filter] as const,
  one: (id: string) => [...adKeys.all, "one", id] as const,
  comments: (id: string) => [...adKeys.all, "comments", id] as const,
  reaction: (id: string, userId: string) => [...adKeys.all, "reaction", id, userId] as const,
};

export const useAd = (id: string, refetchOnMount: true | "always" = true) =>
  useQuery({
    queryKey: adKeys.one(id),
    queryFn: async ({ signal }) =>
      toAd(
        await run<AdRow>(
          "one ad",
          supabase
            .from("ads")
            .select(AD_COLUMNS)
            .eq("id", id)
            .is("deleted_at", null)
            .abortSignal(signal)
            .single()
            .overrideTypes<AdRow, { merge: false }>(),
        ),
      ),
    enabled: !!id,
    refetchOnMount,
  });

export const useComments = (adId: string) =>
  useQuery({
    queryKey: adKeys.comments(adId),
    queryFn: async ({ signal }) => {
      const rows = await run<CommentRow[]>(
        "ad comments",
        supabase
          .from("ad_comments")
          .select("id, text, created_at, author:profiles!author_id(full_name, avatar_color, avatar_url)")
          .eq("ad_id", adId)
          .order("created_at", { ascending: false })
          .limit(MOST_COMMENTS)
          .abortSignal(signal)
          .overrideTypes<CommentRow[], { merge: false }>(),
      );
      return rows.map(toComment);
    },
    enabled: !!adId,
  });

export const useMyReaction = (adId: string, userId: string) =>
  useQuery({
    queryKey: adKeys.reaction(adId, userId),
    queryFn: async ({ signal }): Promise<ReactionType | null> => {
      const rows = await run<{ reaction: ReactionType }[]>(
        "my reaction",
        supabase
          .from("ad_reactions")
          .select("reaction")
          .eq("ad_id", adId)
          .eq("user_id", userId)
          .limit(1)
          .abortSignal(signal),
      );
      return rows[0]?.reaction ?? null;
    },
    enabled: !!adId,
  });

// --- Changing --------------------------------------------------------------------------

/**
 * Sends a new ad with its payment, or an ad that was changed back to review. The payment is
 * made first, because an ad can't be without one, and is marked paid by an admin. What was
 * paid stays with the ad, so correcting it costs nothing.
 */
export async function saveAd(draft: Draft, userId: string, isNew: boolean): Promise<void> {
  const { id, plan, payment } = draft;
  const values = {
    title: draft.title.trim(),
    text: draft.text.trim(),
    link_url: websiteOf(draft.website),
    category: draft.category,
    fda_approval_id: needsFda(draft.category) ? draft.fdaNumber.trim() : null,
  };
  let isAdded = false;
  if (isNew) {
    await addRow("payments", "ad payment", {
      ...payment,
      amount_due: plan.price,
      currency: "GHS",
      initiated_by: userId,
    });
    isAdded = await addRow("ads", "send ad", {
      ...values,
      id,
      advertiser_id: userId,
      status: "pending",
      plan_id: plan.id,
      plan_name: plan.name,
      plan_duration_days: plan.days,
      plan_price: plan.price,
      plan_currency: "GHS",
      payment_id: payment.id,
    });
  }
  if (!isAdded) {
    const review = { status: "pending", status_reason: null, reviewed_by: null, reviewed_at: null };
    await changeRow("ads", "change ad", id, { ...values, ...review }, ["pending", "rejected"]);
  }
  const ids = draft.media.map((one) => one.id).sort((a, b) => a.localeCompare(b));
  const media = draft.media.map((one, index) => ({
    id: ids[index],
    ad_id: id,
    type: one.type,
    uri: one.url,
    size_bytes: one.sizeBytes,
    width: one.width,
    height: one.height,
    duration_ms: one.durationMs,
  }));
  if (isNew && !media.length && isAdded) return;
  try {
    await replaceRows("ad_media", "ad_id", id, media);
  } catch {
    throw new PartlySent();
  }
}

/** The advertiser's own switch. The database checks that the step is allowed. */
export async function setLifecycle(id: string, status: "approved" | "inactive" | "closed"): Promise<void> {
  await run(`ad ${status}`, supabase.rpc("set_own_ad_lifecycle", { p_ad_id: id, p_new_status: status }));
}

/** Hides it for everyone. */
export async function deleteAd(id: string): Promise<void> {
  if (!(await softDeleteContent("ad", id))) throw new AppError("other", "ad not deleted");
}

/** The same one again takes it back. */
export async function react(adId: string, reaction: ReactionType): Promise<void> {
  await run("react to ad", supabase.rpc("toggle_ad_reaction", { p_ad_id: adId, p_reaction: reaction }));
}

/** The counts as they will be, so that a tap shows at once. */
export function afterReaction(
  { likes, dislikes }: Pick<Ad, "likes" | "dislikes">,
  before: ReactionType | null,
  pressed: ReactionType,
): { likes: number; dislikes: number; mine: ReactionType | null } {
  const mine = before === pressed ? null : pressed;
  const step = (kind: ReactionType) => Number(mine === kind) - Number(before === kind);
  return { likes: Math.max(0, likes + step("like")), dislikes: Math.max(0, dislikes + step("dislike")), mine };
}

export async function addComment(id: string, adId: string, userId: string, text: string): Promise<void> {
  await addRow("ad_comments", "comment on ad", { id, ad_id: adId, author_id: userId, text: text.trim() });
}

export async function reportAd(adId: string, userId: string, reason: string): Promise<void> {
  await addRow("ad_reports", "report ad", { id: newId(), ad_id: adId, reporter_id: userId, reason: reason.trim() });
}
