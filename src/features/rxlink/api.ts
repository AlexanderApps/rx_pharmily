import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import type { Media } from "@/features/media/media";
import { AppError } from "@/lib/app-error";
import { addRow } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { newPlaceIn, storeAt } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { RxLinkImageType, RxLinkStatus } from "./types/rxlink.types";

/** What a request looks like in the list. */
export interface LinkRequestItem {
  id: string;
  code: string;
  title: string;
  createdAt: string;
  status: RxLinkStatus;
  photoCount: number;
  answerCount: number;
}

export interface LinkMessage {
  id: string;
  text: string;
  isMine: boolean;
  createdAt: string;
}

export interface LinkRequest extends Omit<LinkRequestItem, "photoCount" | "answerCount"> {
  /** Where the photos are stored. */
  photos: { id: string; place: string }[];
  kind: RxLinkImageType;
  /** Oldest first. What they wrote with the request is the first one. */
  messages: LinkMessage[];
  /** Why nobody can help with it. */
  reason: string | null;
}

interface BaseRow {
  id: string;
  code: string;
  comment: string | null;
  status: RxLinkStatus;
  created_at: string;
  requester_closed_at: string | null;
}

interface ItemRow extends BaseRow {
  photos: { count: number }[];
  answers: { count: number }[];
}

interface RequestRow extends BaseRow {
  rejection_reason: string | null;
  photos: { id: string; storage_path: string; image_type: RxLinkImageType; created_at: string }[];
  messages: { id: string; sender_id: string; message: string; created_at: string }[];
}

const BASE = "id, code, comment, status, created_at, requester_closed_at";

const LONGEST_TITLE = 60;

/** What they look for: the first sentence, or as much of it as fits on a line. */
export function titleOf(comment: string | null): string {
  const [line = ""] = (comment ?? "").trim().split("\n");
  // A dot inside "2.5 mg" isn't the end of a sentence.
  const sentence = line.split(/[.!?]\s/)[0].replace(/[.!?]$/, "").trim();
  if (!sentence) return "Photos only";
  if (sentence.length <= LONGEST_TITLE) return sentence;
  return `${sentence.slice(0, LONGEST_TITLE).replace(/\s+\S*$/, "")}…`;
}

/** It is closed for them as soon as they close it. For the admins only when they have closed it as well. */
export const statusOf = ({ status, requester_closed_at }: Pick<BaseRow, "status" | "requester_closed_at">): RxLinkStatus =>
  requester_closed_at && status !== "rejected" ? "resolved" : status;

const toBase = (row: BaseRow) => ({
  id: row.id,
  code: row.code,
  title: titleOf(row.comment),
  createdAt: row.created_at,
  status: statusOf(row),
});

const oldestFirst = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at);

export function toRequest(row: RequestRow, userId: string): LinkRequest {
  const photos = [...row.photos].sort(oldestFirst);
  const comment = row.comment?.trim();
  return {
    ...toBase(row),
    photos: photos.map(({ id, storage_path }) => ({ id, place: storage_path })),
    kind: photos[0]?.image_type ?? "prescription",
    messages: [
      ...(comment ? [{ id: row.id, text: comment, isMine: true, createdAt: row.created_at }] : []),
      ...[...row.messages].sort(oldestFirst).map((one) => ({
        id: one.id,
        text: one.message,
        isMine: one.sender_id === userId,
        createdAt: one.created_at,
      })),
    ],
    reason: row.status === "rejected" ? row.rejection_reason : null,
  };
}

export const linkKeys = {
  all: ["rxlink"] as const,
  list: (userId: string) => [...linkKeys.all, "list", userId] as const,
  one: (id: string) => [...linkKeys.all, "one", id] as const,
};

export const linkHref = (id?: string) => `/rxlink/record${id ? `?id=${id}` : ""}` as Href;

// An admin can read every request, so these ask for their own ones.

export async function fetchMyRequests(userId: string, cursor: Cursor | null, signal: AbortSignal): Promise<Page<LinkRequestItem>> {
  let query = supabase
    .from("rxlink_requests")
    .select(`${BASE}, photos:rxlink_images(count), answers:rxlink_responses(count)`)
    .eq("created_by", userId)
    .neq("answers.sender_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<ItemRow[]>("RxLink requests", query.abortSignal(signal));
  return toPage(rows, (row) => ({
    ...toBase(row),
    photoCount: row.photos[0]?.count ?? 0,
    answerCount: row.answers[0]?.count ?? 0,
  }));
}

const isOpenStatus = (status: RxLinkStatus) => status !== "rejected" && status !== "resolved";

export const isOpenRequest = ({ status }: Pick<LinkRequest, "status">) => isOpenStatus(status);

/** Looks for answers by itself while the request is open. */
export const useLinkRequest = (id: string, userId: string) =>
  useQuery({
    queryKey: linkKeys.one(id),
    queryFn: async ({ signal }) => {
      const row = await run<RequestRow | null>(
        "RxLink request",
        supabase
          .from("rxlink_requests")
          .select(
            `${BASE}, rejection_reason, photos:rxlink_images(id, storage_path, image_type, created_at), messages:rxlink_responses(id, sender_id, message, created_at)`,
          )
          .eq("id", id)
          .eq("created_by", userId)
          .abortSignal(signal)
          .maybeSingle(),
      );
      if (!row) throw new AppError("not-found", "RxLink request: no such request");
      return toRequest(row, userId);
    },
    enabled: !!id,
    refetchInterval: ({ state }) => (state.data && isOpenRequest(state.data) ? 30_000 : false),
  });

export const refreshLinks = (client: QueryClient) => client.invalidateQueries({ queryKey: linkKeys.all });

export const sendLinkMessage = (id: string, requestId: string, userId: string, text: string) =>
  addRow("rxlink_responses", "RxLink message", { id, request_id: requestId, sender_id: userId, message: text.trim() });

export const closeLinkRequest = (id: string) =>
  run("close RxLink request", supabase.rpc("close_rxlink_request_as_requester", { p_request_id: id }));

const BUCKET = "rxlink-images";

export interface NewLinkRequest {
  id: string;
  kind: RxLinkImageType;
  text: string;
  /** Still on their phone or computer. */
  photos: Media[];
}

/**
 * The photos go first, so an admin never finds a request without them. `stored` remembers what
 * arrived, and a second try goes on from there.
 */
export async function sendLinkRequest(request: NewLinkRequest, userId: string, stored: Map<string, string>): Promise<void> {
  for (const { id, url } of request.photos) {
    if (stored.has(id)) continue;
    const place = newPlaceIn(userId, url);
    await storeAt(BUCKET, place, url);
    stored.set(id, place);
  }
  await addRow("rxlink_requests", "new RxLink request", {
    id: request.id,
    // Two people who send at the same moment need two codes.
    code: `RL-${new Date().getFullYear()}-${request.id.slice(0, 8).toUpperCase()}`,
    comment: request.text.trim() || null,
    status: "pending",
    created_by: userId,
  });
  for (const { id } of request.photos) {
    await addRow("rxlink_images", "RxLink photo", {
      id,
      request_id: request.id,
      storage_path: stored.get(id),
      image_type: request.kind,
    });
  }
}

/** They stay on the phone or computer until the request is sent. */
export const keepPhoto = async (uri: string) => ({ ok: true as const, url: uri });

