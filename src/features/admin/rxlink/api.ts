import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { titleOfRequest } from "@/features/rxlink/api";
import type { RxLinkImageType, RxLinkStatus } from "@/features/rxlink/types/rxlink.types";
import type { TalkMessage } from "@/features/talk/talk";
import { AppError } from "@/lib/app-error";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { linksThatWait } from "../queues";

export type LinkView = "waiting" | "answered" | "closed";

export interface LinkItem {
  id: string;
  code: string;
  title: string;
  /** "Ama Boateng · wrote back", "Naa Adjei · 1 photo" */
  note: string;
  kind: RxLinkImageType;
  status: RxLinkStatus;
  /** Since when it waits, or when it was sent. */
  since: string;
}

export interface LinkCase {
  id: string;
  code: string;
  title: string;
  status: RxLinkStatus;
  createdAt: string;
  personId: string;
  person: string;
  region: string | null;
  lookedAtBy: string | null;
  photos: { id: string; place: string }[];
  /** Oldest first. What they wrote with the request is the first one. */
  messages: TalkMessage[];
  /** Why nobody could help. */
  reason: string | null;
  isClosedByAsker: boolean;
  /** There is an answer, and they wrote again after it. */
  hasWrittenBack: boolean;
}

interface BaseRow {
  id: string;
  code: string;
  comment: string | null;
  status: RxLinkStatus;
  created_at: string;
  waits_since: string | null;
  requester_closed_at: string | null;
  admin_closed_at: string | null;
  person: { id: string; full_name: string; region: string | null } | null;
}

interface ItemRow extends BaseRow {
  photos: { image_type: RxLinkImageType }[];
}

interface CaseRow extends BaseRow {
  rejection_reason: string | null;
  looker: { full_name: string } | null;
  photos: { id: string; storage_path: string; created_at: string }[];
  messages: { id: string; sender_id: string; message: string; created_at: string; sender: { full_name: string } | null }[];
}

const BASE =
  "id, code, comment, status, created_at, waits_since, requester_closed_at, admin_closed_at, person:profiles!created_by(id, full_name, region)";

export const linkAdminKeys = {
  list: (view: LinkView) => ["admin", "rxlink", "list", view],
  one: (id: string) => ["admin", "rxlink", "one", id],
};

export const linkAdminHref = (id?: string) => `/admin/rxlink/record${id ? `?id=${id}` : ""}` as Href;

/** Closed for an admin as soon as either side closed it. */
export const adminStatus = (row: Pick<BaseRow, "status" | "requester_closed_at" | "admin_closed_at">): RxLinkStatus =>
  row.status !== "rejected" && (row.requester_closed_at || row.admin_closed_at) ? "resolved" : row.status;

export function toLinkItem(row: ItemRow, view: LinkView): LinkItem {
  const count = row.photos.length;
  const isBack = view === "waiting" && row.status === "responded";
  return {
    id: row.id,
    code: row.code,
    title: titleOfRequest(row.comment),
    note: [row.person?.full_name ?? "Someone", isBack ? "wrote back" : count ? `${count} photo${count === 1 ? "" : "s"}` : null].filter(Boolean).join(" · "),
    kind: row.photos[0]?.image_type ?? "prescription",
    status: adminStatus(row),
    since: view === "waiting" ? (row.waits_since ?? row.created_at) : row.created_at,
  };
}

const OPEN: RxLinkStatus[] = ["pending", "acknowledged", "responded"];
const MOST = 200;

export async function fetchLinks(view: LinkView, cursor: Cursor | null, signal: AbortSignal): Promise<Page<LinkItem>> {
  const columns = `${BASE}, photos:rxlink_images(image_type)`;
  if (view === "waiting") {
    const waiting = await run<ItemRow[]>(
      "RxLink waiting",
      linksThatWait(columns).limit(MOST).abortSignal(signal).overrideTypes<ItemRow[], { merge: false }>(),
    );
    return { items: waiting.map((row) => toLinkItem(row, view)), next: null };
  }
  let query = supabase.from("rxlink_requests").select(columns);
  query =
    view === "answered"
      ? query.in("status", OPEN).is("waits_since", null).is("requester_closed_at", null).is("admin_closed_at", null)
      : query.or("status.in.(rejected,resolved),requester_closed_at.not.is.null,admin_closed_at.not.is.null");
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<ItemRow[]>(
    `RxLink ${view}`,
    query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE + 1)
      .abortSignal(signal)
      .overrideTypes<ItemRow[], { merge: false }>(),
  );
  return toPage(rows, (row) => toLinkItem(row, view));
}

const oldestFirst = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at);

export function toLinkCase(row: CaseRow): LinkCase {
  const person = row.person?.full_name ?? "Someone";
  const comment = row.comment?.trim();
  return {
    id: row.id,
    code: row.code,
    title: titleOfRequest(row.comment),
    status: adminStatus(row),
    createdAt: row.created_at,
    personId: row.person?.id ?? "",
    person,
    region: row.person?.region ?? null,
    lookedAtBy: row.looker?.full_name ?? null,
    photos: [...row.photos].sort(oldestFirst).map(({ id, storage_path }) => ({ id, place: storage_path })),
    messages: [
      ...(comment ? [{ id: row.id, text: comment, isMine: false, name: person, createdAt: row.created_at }] : []),
      ...[...row.messages].sort(oldestFirst).map((one) => ({
        id: one.id,
        text: one.message,
        isMine: one.sender_id !== row.person?.id,
        name: one.sender?.full_name ?? "Someone",
        createdAt: one.created_at,
      })),
    ],
    reason: row.status === "rejected" ? row.rejection_reason : null,
    isClosedByAsker: !!row.requester_closed_at,
    hasWrittenBack: adminStatus(row) === "responded" && !!row.waits_since,
  };
}

export const isOpenLink = ({ status }: Pick<LinkCase, "status">) => OPEN.includes(status);

/** Looks for new messages by itself while the request is open. */
export const useLinkCase = (id: string | undefined) =>
  useQuery({
    queryKey: linkAdminKeys.one(id ?? ""),
    queryFn: async ({ signal }) => {
      const row = await run<CaseRow | null>(
        "RxLink request",
        supabase
          .from("rxlink_requests")
          .select(
            `${BASE}, rejection_reason, looker:profiles!acknowledged_by(full_name), photos:rxlink_images(id, storage_path, created_at), messages:rxlink_responses(id, sender_id, message, created_at, sender:profiles!sender_id(full_name))`,
          )
          .eq("id", id ?? "")
          .abortSignal(signal)
          .maybeSingle()
          .overrideTypes<CaseRow, { merge: false }>(),
      );
      if (!row) throw new AppError("not-found", "RxLink request: no such request");
      return toLinkCase(row);
    },
    enabled: !!id,
    refetchInterval: ({ state }) => (state.data && isOpenLink(state.data) ? 30_000 : false),
  });

export const takeLink = (id: string) => run("look for it", supabase.rpc("acknowledge_rxlink_request", { p_request_id: id }));

export const rejectLink = (id: string, reason: string) =>
  run("not possible", supabase.rpc("reject_rxlink_request", { p_request_id: id, p_reason: reason }));

export const closeLink = (id: string) => run("close RxLink request", supabase.rpc("close_rxlink_request_as_admin", { p_request_id: id }));
