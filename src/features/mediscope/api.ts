import { useQuery } from "@tanstack/react-query";
import {
  AUDIENCE_COLUMNS,
  audienceRows,
  toAudienceRule,
  type AudienceRow,
  type AudienceRule,
  type AudienceScope,
} from "@/features/audience/audience";
import { mineFilter, type Mine } from "@/features/auth/mine";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow, replaceRows } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { queryClient } from "@/lib/query-client";
import { run } from "@/lib/run";
import { softDeleteContent } from "@/lib/soft-delete";
import { supabase } from "@/lib/supabase";
import { getMediscopeEffectiveDeadline } from "@/shared/utils/deadline";
import { searchPattern } from "@/shared/utils/search-text";
import type { AnswerDraft } from "./answer/answer-draft";
import type { Draft } from "./draft";
import type { MediscopeAvailability, MediscopeStatus } from "./types/mediscope.types";

/** One search in a list. */
export interface SearchListItem {
  id: string;
  code: string;
  product: string;
  status: MediscopeStatus;
  /** Always there. A search without one closes some days after it was made. */
  deadline: string;
  createdAt: string;
  facilityId: string;
  facilityName: string;
  facilityLocation: string;
  /** Only for the people who asked. */
  answerCount: number;
  /** Who had it, once it was found. */
  foundAt: string | null;
  isRemoved: boolean;
}

export interface SearchRecord extends SearchListItem {
  createdBy: string;
  publishedAt: string | null;
  isCustomProduct: boolean;
  note: string;
  photoUrl: string | null;
  scope: AudienceScope;
  rules: AudienceRule[];
  foundAnswerId: string | null;
  /** Sent by the facility's ERP. It can be closed here, but not rewritten. */
  isFromErp: boolean;
  removedReason: string | null;
}

/** "I have this", from one facility. */
export interface Answer {
  id: string;
  requestId: string;
  createdBy: string;
  createdAt: string;
  facilityId: string;
  facilityName: string;
  /** Where that facility is, when it is known. */
  place: string;
  isVerified: boolean;
  availability: MediscopeAvailability;
  price: number;
  currency: string;
  note: string;
  isRemoved: boolean;
}

/** One of my own, with the search it was for. */
export interface MyAnswer extends Answer {
  /** Missing when the database doesn't show the search to this person any more. */
  search: { code: string; product: string; facilityName: string; isChosen: boolean } | null;
}

// --- How long a search without a deadline stays open -----------------------------------

const USUAL_DAYS = 30;

/** Set by an admin, for searches that were posted without a closing time. */
const openDays = () =>
  queryClient.fetchQuery({
    queryKey: ["mediscope-open-days"],
    queryFn: async () => {
      const rows = await run<{ value: unknown }[]>(
        "days a search stays open",
        supabase.from("app_settings").select("value").eq("key", "mediscope_default_deadline_days").limit(1),
      );
      return Number(rows[0]?.value) || USUAL_DAYS;
    },
    staleTime: 60 * 60_000,
  });

/** Still open: before its own deadline, or young enough when it has none. */
export function openFilter(days: number, now = Date.now()): string {
  const since = new Date(now - days * 24 * 60 * 60_000).toISOString();
  return `submission_deadline.gt."${new Date(now).toISOString()}",and(submission_deadline.is.null,created_at.gt."${since}")`;
}

/** Open and expired are the same word in the database. The time tells them apart. */
export function statusFilter(statuses: MediscopeStatus[], days: number, now = Date.now()): string {
  const since = new Date(now - days * 24 * 60 * 60_000).toISOString();
  const over = `submission_deadline.lte."${new Date(now).toISOString()}",and(submission_deadline.is.null,created_at.lte."${since}")`;
  return statuses
    .map((status) => {
      if (status === "published") return `and(status.eq.published,or(${openFilter(days, now)}))`;
      if (status === "expired") return `status.eq.expired,and(status.eq.published,or(${over}))`;
      return `status.eq.${status}`;
    })
    .join(",");
}

// --- Reading ---------------------------------------------------------------------------

interface ListRow {
  id: string;
  code: string;
  product: string;
  status: MediscopeStatus;
  submission_deadline: string | null;
  created_at: string;
  is_removed: boolean | null;
  facility_id: string;
  facility: { name: string; location: string | null } | null;
  answers?: { count: number }[];
  found?: { vendor: { name: string } | null } | null;
}

const OWN_COLUMNS = "id, code, product, status, submission_deadline, created_at, is_removed, facility_id";
const LIST_COLUMNS = `${OWN_COLUMNS}, facility:facilities!facility_id(name, location)`;
const NO_FACILITY = "Facility not available";

export function toListItem(row: ListRow, days: number, now = Date.now()): SearchListItem {
  const deadline = getMediscopeEffectiveDeadline(row.submission_deadline ?? undefined, row.created_at, days);
  return {
    id: row.id,
    code: row.code,
    product: row.product,
    status: row.status === "published" && deadline.getTime() <= now ? "expired" : row.status,
    deadline: deadline.toISOString(),
    createdAt: row.created_at,
    facilityId: row.facility_id,
    facilityName: row.facility?.name ?? NO_FACILITY,
    facilityLocation: row.facility?.location ?? "",
    answerCount: row.answers?.[0]?.count ?? 0,
    foundAt: row.found?.vendor?.name ?? null,
    isRemoved: !!row.is_removed,
  };
}

/** Looks at the medicine, the code and the facility. The last is another table, so it is looked up first. */
async function searchFilter(text: string, signal: AbortSignal): Promise<string | null> {
  const pattern = searchPattern(text);
  if (!pattern) return null;
  const facilities = await run<{ id: string }[]>(
    "facilities found",
    supabase
      .from("facilities")
      .select("id")
      .or(`name.ilike."${pattern}",location.ilike."${pattern}"`)
      .limit(100)
      .abortSignal(signal),
  );
  return [
    `product.ilike."${pattern}"`,
    `code.ilike."${pattern}"`,
    ...(facilities.length ? [`facility_id.in.(${facilities.map((one) => one.id).join(",")})`] : []),
  ].join(",");
}

/** What others are looking for now, newest first. */
export async function fetchMarket(
  text: string,
  regions: string[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<SearchListItem>> {
  const [days, found] = await Promise.all([openDays(), searchFilter(text, signal)]);
  const columns = regions.length ? LIST_COLUMNS.replace("!facility_id(", "!facility_id!inner(") : LIST_COLUMNS;
  let query = supabase
    .from("mediscope_requests")
    .select(columns)
    .eq("status", "published")
    .eq("is_active", true)
    .eq("is_removed", false)
    .is("deleted_at", null)
    .or(openFilter(days))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (regions.length) query = query.in("facility.region", regions);
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<ListRow[]>("open searches", query.abortSignal(signal).overrideTypes<ListRow[], { merge: false }>());
  return toPage(rows, (row) => toListItem(row, days));
}

/** The ones with these ids that this person may see, in no order. */
export async function fetchSearchesById(ids: string[], signal: AbortSignal): Promise<SearchListItem[]> {
  const [days, rows] = await Promise.all([
    openDays(),
    run<ListRow[]>(
      "searches by id",
      supabase
        .from("mediscope_requests")
        .select(LIST_COLUMNS)
        .in("id", ids)
        .is("deleted_at", null)
        .abortSignal(signal)
        .overrideTypes<ListRow[], { merge: false }>(),
    ),
  ]);
  return rows.map((row) => toListItem(row, days));
}

/** What this person and their facilities looked for, whatever became of it. */
export async function fetchMySearches(
  mine: Mine,
  text: string,
  statuses: MediscopeStatus[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<SearchListItem>> {
  const [days, found] = await Promise.all([openDays(), searchFilter(text, signal)]);
  let query = supabase
    .from("mediscope_requests")
    .select(
      `${LIST_COLUMNS}, answers:mediscope_responses!request_id(count), found:mediscope_responses!fulfilled_response_id(vendor:facilities!vendor_facility_id(name))`,
    )
    .or(mineFilter(mine, "facility_id"))
    .eq("answers.is_removed", false)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (statuses.length) query = query.or(statusFilter(statuses, days));
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<ListRow[]>("my searches", query.abortSignal(signal).overrideTypes<ListRow[], { merge: false }>());
  return toPage(rows, (row) => toListItem(row, days));
}

interface AnswerRow {
  id: string;
  request_id: string;
  created_by: string;
  created_at: string;
  vendor_facility_id: string;
  availability: MediscopeAvailability;
  facility_where_available: string;
  cost: number | string;
  currency: string;
  comment: string | null;
  is_removed: boolean | null;
  vendor: { name: string; location: string | null; kyc_status: string | null } | null;
  request?: {
    code: string;
    product: string;
    fulfilled_response_id: string | null;
    facility: { name: string } | null;
  } | null;
}

const ANSWER_COLUMNS =
  "id, request_id, created_by, created_at, vendor_facility_id, availability, facility_where_available, cost, currency, comment, is_removed, vendor:facilities!vendor_facility_id(name, location, kyc_status)";

export function toAnswer(row: AnswerRow): Answer {
  const facilityName = row.vendor?.name ?? NO_FACILITY;
  // The ERP lets people type where it is. In the app it is the facility itself.
  const typed = row.facility_where_available.trim();
  return {
    id: row.id,
    requestId: row.request_id,
    createdBy: row.created_by,
    createdAt: row.created_at,
    facilityId: row.vendor_facility_id,
    facilityName,
    place: typed && typed !== facilityName ? typed : (row.vendor?.location ?? ""),
    isVerified: row.vendor?.kyc_status === "verified",
    availability: row.availability,
    price: Number(row.cost),
    currency: row.currency,
    note: row.comment?.trim() ?? "",
    isRemoved: !!row.is_removed,
  };
}

export function toMyAnswer(row: AnswerRow): MyAnswer {
  const { request } = row;
  return {
    ...toAnswer(row),
    search: request
      ? {
          code: request.code,
          product: request.product,
          facilityName: request.facility?.name ?? NO_FACILITY,
          isChosen: request.fulfilled_response_id === row.id,
        }
      : null,
  };
}

/** What this person and their facilities answered, newest first. */
export async function fetchMyAnswers(
  mine: Mine,
  text: string,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<MyAnswer>> {
  const pattern = searchPattern(text);
  let query = supabase
    .from("mediscope_responses")
    // Searching looks at the search it was for, so answers to one that isn't shown any more drop out.
    .select(
      `${ANSWER_COLUMNS}, request:mediscope_requests!request_id${pattern ? "!inner" : ""}(code, product, fulfilled_response_id, facility:facilities!facility_id(name))`,
    )
    .or(mineFilter(mine, "vendor_facility_id"))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (pattern) query = query.or(`product.ilike."${pattern}",code.ilike."${pattern}"`, { referencedTable: "request" });
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<AnswerRow[]>("my answers", query.abortSignal(signal).overrideTypes<AnswerRow[], { merge: false }>());
  return toPage(rows, toMyAnswer);
}

interface RecordRow extends ListRow {
  created_by: string;
  published_at: string | null;
  is_custom_product: boolean;
  comment: string | null;
  image_url: string | null;
  visibility_scope: AudienceScope;
  fulfilled_response_id: string | null;
  removed_reason: string | null;
  creator: { is_connector: boolean } | null;
  rules: AudienceRow[];
}

const RECORD_COLUMNS = `${LIST_COLUMNS}, created_by, published_at, is_custom_product, comment, image_url, visibility_scope, fulfilled_response_id, removed_reason, creator:profiles!created_by(is_connector), rules:mediscope_visibility_rules(${AUDIENCE_COLUMNS})`;

export const toRecord = (row: RecordRow, days: number): SearchRecord => ({
  ...toListItem(row, days),
  createdBy: row.created_by,
  publishedAt: row.published_at,
  isCustomProduct: row.is_custom_product,
  note: row.comment?.trim() ?? "",
  photoUrl: row.image_url,
  scope: row.visibility_scope,
  rules: row.rules.map(toAudienceRule),
  foundAnswerId: row.fulfilled_response_id,
  isFromErp: !!row.creator?.is_connector,
  removedReason: row.removed_reason,
});

export async function fetchSearch(id: string, signal?: AbortSignal): Promise<SearchRecord> {
  let query = supabase.from("mediscope_requests").select(RECORD_COLUMNS).eq("id", id).is("deleted_at", null);
  if (signal) query = query.abortSignal(signal);
  const [days, row] = await Promise.all([
    openDays(),
    run<RecordRow>("one search", query.single().overrideTypes<RecordRow, { merge: false }>()),
  ]);
  return toRecord(row, days);
}

/** All answers for whoever asked, and only their own for everyone else. Newest first. */
export async function fetchAnswers(requestId: string, signal: AbortSignal): Promise<Answer[]> {
  const rows = await run<AnswerRow[]>(
    "answers",
    supabase
      .from("mediscope_responses")
      .select(ANSWER_COLUMNS)
      .eq("request_id", requestId)
      .eq("is_removed", false)
      .order("created_at", { ascending: false })
      .abortSignal(signal)
      .overrideTypes<AnswerRow[], { merge: false }>(),
  );
  return rows.map(toAnswer);
}

/** What came of it: "2 answers", "Found at Lakeside Pharmacy". */
export function outcomeOf({ status, answerCount, foundAt }: SearchListItem): string {
  if (status === "draft") return "Not published yet";
  if (status === "fulfilled") return foundAt ? `Found at ${foundAt}` : "Found";
  if (!answerCount) return status === "published" ? "No answers yet" : "No answers";
  const answers = `${answerCount} ${answerCount === 1 ? "answer" : "answers"}`;
  return status === "published" ? answers : `${answers}, none chosen`;
}

export type AnswerOrder = "newest" | "cheapest";

/** They come newest first. Prices in different currencies can't be compared, so those stay in their own group. */
export const inOrder = (answers: Answer[], order: AnswerOrder): Answer[] =>
  order === "newest" ? answers : [...answers].sort((a, b) => a.currency.localeCompare(b.currency) || a.price - b.price);

export const mediscopeKeys = {
  all: ["mediscope"] as const,
  market: (text: string, regions: string[]) => [...mediscopeKeys.all, "market", text, regions] as const,
  searches: (mine: Mine, text: string, statuses: string[]) => [...mediscopeKeys.all, "mine", mine, text, statuses] as const,
  myAnswers: (mine: Mine, text: string) => [...mediscopeKeys.all, "my-answers", mine, text] as const,
  one: (id: string) => [...mediscopeKeys.all, "one", id] as const,
  answers: (id: string) => [...mediscopeKeys.all, "answers", id] as const,
};

export const useSearch = (id: string, refetchOnMount: true | "always" = true) =>
  useQuery({
    queryKey: mediscopeKeys.one(id),
    queryFn: ({ signal }) => fetchSearch(id, signal),
    enabled: !!id,
    refetchOnMount,
  });

export const useAnswers = (id: string) =>
  useQuery({ queryKey: mediscopeKeys.answers(id), queryFn: ({ signal }) => fetchAnswers(id, signal), enabled: !!id });

// --- Changing --------------------------------------------------------------------------

const change = (label: string, id: string, values: Record<string, unknown>, onlyIf?: MediscopeStatus[]) =>
  changeRow("mediscope_requests", label, id, values, onlyIf);

/** Opening one again also forgets who had it. */
export async function setStatus(
  search: Pick<SearchRecord, "id" | "publishedAt">,
  status: "published" | "closed" | "cancelled",
): Promise<void> {
  const isFirstTime = status === "published" && !search.publishedAt;
  await change(`search ${status}`, search.id, {
    status,
    ...(status === "published" ? { fulfilled_response_id: null } : {}),
    ...(isFirstTime ? { published_at: new Date().toISOString() } : {}),
  });
}

export async function markFound(id: string, answerId: string): Promise<void> {
  await change("mark as found", id, { status: "fulfilled", fulfilled_response_id: answerId }, ["published", "expired", "closed"]);
}

/** Also opens one again that expired, was closed or was found. */
export async function extendDeadline(id: string, deadline: Date): Promise<void> {
  await change("keep a search open", id, {
    submission_deadline: deadline.toISOString(),
    status: "published",
    fulfilled_response_id: null,
  });
}

/** Hides it for everyone. Only the person who made it can. */
export async function deleteSearch(id: string): Promise<void> {
  if (!(await softDeleteContent("mediscope_request", id))) throw new AppError("other", "search not deleted");
}

/** Saves the search and who may see it. A new one is always a draft: publishing is what alerts people. */
export async function saveSearch(draft: Draft, userId: string, isNew: boolean): Promise<void> {
  const values = {
    facility_id: draft.facilityId,
    product: draft.product.trim(),
    is_custom_product: draft.isCustomProduct,
    comment: draft.note.trim() || null,
    image_url: draft.photoUrl,
    submission_deadline: draft.deadline.toISOString(),
    visibility_scope: draft.scope,
  };
  const isAdded =
    isNew &&
    (await addRow("mediscope_requests", "new search", {
      ...values,
      id: draft.id,
      code: `MS-${new Date().getFullYear()}-${draft.id.slice(0, 8).toUpperCase()}`,
      created_by: userId,
      status: "draft",
    }));
  if (!isAdded) await change("save search", draft.id, values, ["draft", "published"]);
  await replaceRows(
    "mediscope_visibility_rules",
    "request_id",
    draft.id,
    audienceRows(draft.scope, draft.rules).map((rule) => ({ ...rule, request_id: draft.id })),
  );
}

/** Whoever asked is told when it arrives. The database would take a late one, so that is checked first. */
export async function sendAnswer(answer: AnswerDraft, requestId: string, userId: string, isNew: boolean): Promise<void> {
  const { status, isRemoved } = await fetchSearch(requestId);
  if (status !== "published" || isRemoved) throw new AppError("not-found", "search closed while answering");
  const values = {
    vendor_facility_id: answer.facilityId,
    availability: answer.availability,
    facility_where_available: answer.place,
    cost: answer.price,
    currency: answer.currency,
    comment: answer.note.trim() || null,
  };
  const isAdded =
    isNew &&
    (await addRow("mediscope_responses", "send answer", {
      ...values,
      id: answer.id,
      request_id: requestId,
      created_by: userId,
    }));
  if (!isAdded) await changeRow("mediscope_responses", "change answer", answer.id, values);
}
