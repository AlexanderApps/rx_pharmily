import { AppError } from "@/lib/app-error";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";
import type { Draft } from "./draft";
import type { RxRfqResponseStatusType, RxRfqStatusType, RxRfqVisibilityRuleType, RxRfqVisibilityScope } from "./types/rxrfqs.types";

/** One request in a list. */
export interface RxRfqListItem {
  id: string;
  code: string;
  title: string;
  status: RxRfqStatusType;
  deadline: string;
  createdAt: string;
  itemCount: number;
  /** Only for the people who asked. Nobody else may know. */
  quoteCount: number;
  isRemoved: boolean;
  facilityId: string;
  facilityName: string;
  facilityLocation: string;
}

export interface RxRfqItemLine {
  id: string;
  medicineId: string;
  name: string;
  quantity: number;
  unit: string;
  allowsAlternatives: boolean;
  comment: string | null;
}

export interface RxRfqRule {
  id: string;
  type: RxRfqVisibilityRuleType;
  /** The region, the kind of facility, or the name of the one facility. */
  value: string;
  facilityId: string | null;
}

export interface RxRfqRecord extends RxRfqListItem {
  createdBy: string;
  publishedAt: string | null;
  /** All of what they wrote, when the title doesn't say it already. */
  about: string | null;
  categories: string[];
  terms: string;
  note: string;
  incoterms: string;
  currency: string;
  minShelfLifeMonths: number;
  isShelfLifeStrict: boolean;
  deliveryDate: string;
  scope: RxRfqVisibilityScope;
  rules: RxRfqRule[];
  items: RxRfqItemLine[];
  awardedQuoteId: string | null;
  awardedAt: string | null;
  removedReason: string | null;
}

/** One quote, for whoever asked or sent it. Its prices load when it is opened. */
export interface QuoteListItem {
  id: string;
  requestId: string;
  createdBy: string;
  vendorId: string;
  status: RxRfqResponseStatusType;
  vendorName: string;
  currency: string;
  total: number;
  itemCount: number;
  createdAt: string;
  submittedAt: string | null;
  deliveryDate: string;
  validUntil: string;
  isRemoved: boolean;
  /** Missing when the database doesn't show the request to this person any more. */
  request: { code: string; title: string; facilityName: string } | null;
}

export interface MarketFilters {
  regions: string[];
  categories: string[];
}

/** Whose requests and quotes count as "mine": this person's, and those of their facilities. */
export interface Mine {
  userId: string;
  facilityIds: string[];
}

const LONGEST_TITLE = 90;

/** The first line of what they wrote, cut at a word if it is long. */
export function titleOf(description: string, code: string): string {
  const line = description.trim().split("\n")[0].trim();
  if (line.length <= LONGEST_TITLE) return line || code;
  const cut = line.slice(0, LONGEST_TITLE);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : LONGEST_TITLE)}…`;
}

/** Nothing in the database marks a request as expired when its time is up, so the date decides. */
export function shownStatus(status: RxRfqStatusType, deadline: string, now = Date.now()): RxRfqStatusType {
  return status === "published" && new Date(deadline).getTime() <= now ? "expired" : status;
}

// --- Reading ---------------------------------------------------------------------------

interface ListRow {
  id: string;
  code: string;
  description: string;
  status: RxRfqStatusType;
  submission_deadline: string;
  created_at: string;
  is_removed: boolean | null;
  facility_id: string;
  facility: { name: string; location: string | null } | null;
  items: { count: number }[];
  quotes?: { count: number }[];
}

const OWN_COLUMNS = "id, code, description, status, submission_deadline, created_at, is_removed, facility_id";
const LIST_COLUMNS = `${OWN_COLUMNS}, facility:facilities!facility_id(name, location), items:rxrfq_items(count)`;

export function toListItem(row: ListRow): RxRfqListItem {
  return {
    id: row.id,
    code: row.code,
    title: titleOf(row.description, row.code),
    status: shownStatus(row.status, row.submission_deadline),
    deadline: row.submission_deadline,
    createdAt: row.created_at,
    itemCount: row.items[0]?.count ?? 0,
    quoteCount: row.quotes?.[0]?.count ?? 0,
    isRemoved: !!row.is_removed,
    facilityId: row.facility_id,
    // Missing when the facility is banned or deleted.
    facilityName: row.facility?.name ?? "Facility not available",
    facilityLocation: row.facility?.location ?? "",
  };
}

const MOST_MATCHES = 100;

/**
 * A search looks at the request, the facility and the medicines on it. Those are three
 * tables, so the last two are looked up first, newest first.
 */
async function searchFilter(text: string, signal: AbortSignal): Promise<string | null> {
  const pattern = searchPattern(text);
  if (!pattern) return null;
  const [facilities, requests] = await Promise.all([
    run<{ id: string }[]>(
      "facilities found",
      supabase
        .from("facilities")
        .select("id")
        .or(`name.ilike."${pattern}",location.ilike."${pattern}"`)
        .limit(MOST_MATCHES)
        .abortSignal(signal),
    ),
    run<{ id: string }[]>(
      "medicines found",
      supabase
        .from("rxrfqs")
        .select("id, rxrfq_items!inner(products!inner(name))")
        .ilike("rxrfq_items.products.name", pattern)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(MOST_MATCHES)
        .abortSignal(signal)
        .overrideTypes<{ id: string }[], { merge: false }>(),
    ),
  ]);
  const ids = (rows: { id: string }[]) => rows.map((row) => row.id).join(",");
  return [
    `code.ilike."${pattern}"`,
    `description.ilike."${pattern}"`,
    ...(facilities.length ? [`facility_id.in.(${ids(facilities)})`] : []),
    ...(requests.length ? [`id.in.(${ids(requests)})`] : []),
  ].join(",");
}

/** The requests anyone can still quote on, newest first. */
export async function fetchMarket(
  text: string,
  { regions, categories }: MarketFilters,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<RxRfqListItem>> {
  const found = await searchFilter(text, signal);
  const columns = regions.length ? LIST_COLUMNS.replace("facilities!facility_id(", "facilities!facility_id!inner(") : LIST_COLUMNS;
  let query = supabase
    .from("rxrfqs")
    .select(columns)
    .eq("status", "published")
    .eq("is_removed", false)
    .gt("submission_deadline", new Date().toISOString())
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (regions.length) query = query.in("facility.region", regions);
  if (categories.length) query = query.overlaps("categories", categories);
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));

  const rows = await run<ListRow[]>("open requests", query.abortSignal(signal).overrideTypes<ListRow[], { merge: false }>());
  return toPage(rows, toListItem);
}

/** Theirs to manage: they asked, or a colleague did. The database lets the same people change it. */
export const isMine = ({ userId, facilityIds }: Mine, createdBy: string, facilityId: string): boolean =>
  createdBy === userId || facilityIds.includes(facilityId);

const mineFilter = ({ userId, facilityIds }: Mine, facilityColumn: string) =>
  [`created_by.eq.${userId}`, ...(facilityIds.length ? [`${facilityColumn}.in.(${facilityIds.join(",")})`] : [])].join(",");

/** What this person and their facilities asked for, whatever became of it. */
export async function fetchMyRequests(
  mine: Mine,
  text: string,
  statuses: RxRfqStatusType[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<RxRfqListItem>> {
  const found = await searchFilter(text, signal);
  let query = supabase
    .from("rxrfqs")
    .select(`${LIST_COLUMNS}, quotes:rxrfq_responses!rxrfq_id(count)`)
    .or(mineFilter(mine, "facility_id"))
    .not("quotes.submitted_at", "is", null)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (statuses.length) query = query.or(statusFilter(statuses));
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));

  const rows = await run<ListRow[]>("my requests", query.abortSignal(signal).overrideTypes<ListRow[], { merge: false }>());
  return toPage(rows, toListItem);
}

/** Open and expired are the same word in the database. The deadline tells them apart. */
export function statusFilter(statuses: RxRfqStatusType[], now = new Date()): string {
  const time = `submission_deadline.X."${now.toISOString()}"`;
  return statuses
    .map((status) => {
      if (status === "published") return `and(status.eq.published,${time.replace("X", "gt")})`;
      if (status === "expired") return `status.eq.expired,and(status.eq.published,${time.replace("X", "lte")})`;
      return `status.eq.${status}`;
    })
    .join(",");
}

interface QuoteRow {
  id: string;
  rxrfq_id: string;
  created_by: string;
  vendor_facility_id: string;
  status: RxRfqResponseStatusType;
  currency: string;
  grand_total: number | string;
  created_at: string;
  submitted_at: string | null;
  estimated_delivery_date: string;
  quote_valid_until: string;
  is_removed: boolean | null;
  vendor: { name: string } | null;
  items: { count: number }[];
  request?: { code: string; description: string; facility: { name: string } | null } | null;
}

const QUOTE_COLUMNS =
  "id, rxrfq_id, created_by, vendor_facility_id, status, currency, grand_total, created_at, submitted_at, estimated_delivery_date, quote_valid_until, is_removed, vendor:facilities!vendor_facility_id(name), items:rxrfq_response_items(count)";

/**
 * The previous app stores every quote as a draft, also the ones it sent. What tells them
 * apart is the time of sending, so that decides everywhere.
 */
const quoteStatus = ({ status, submitted_at }: QuoteRow): RxRfqResponseStatusType =>
  status === "draft" && submitted_at ? "submitted" : status;

export function toQuote(row: QuoteRow): QuoteListItem {
  return {
    id: row.id,
    requestId: row.rxrfq_id,
    createdBy: row.created_by,
    vendorId: row.vendor_facility_id,
    status: quoteStatus(row),
    vendorName: row.vendor?.name ?? "Facility not available",
    currency: row.currency,
    total: Number(row.grand_total),
    itemCount: row.items[0]?.count ?? 0,
    createdAt: row.created_at,
    submittedAt: row.submitted_at,
    deliveryDate: row.estimated_delivery_date,
    validUntil: row.quote_valid_until,
    isRemoved: !!row.is_removed,
    request: row.request
      ? {
          code: row.request.code,
          title: titleOf(row.request.description, row.request.code),
          facilityName: row.request.facility?.name ?? "Facility not available",
        }
      : null,
  };
}

/** The quotes this person and their facilities sent, newest first. */
export async function fetchMyQuotes(
  mine: Mine,
  text: string,
  statuses: RxRfqResponseStatusType[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<QuoteListItem>> {
  const pattern = searchPattern(text);
  let query = supabase
    .from("rxrfq_responses")
    // Searching looks at the request, so quotes whose request isn't shown any more drop out.
    .select(`${QUOTE_COLUMNS}, request:rxrfqs!rxrfq_id${pattern ? "!inner" : ""}(code, description, facility:facilities!facility_id(name))`)
    .or(mineFilter(mine, "vendor_facility_id"))
    .not("submitted_at", "is", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (pattern) {
    query = query.or(`code.ilike."${pattern}",description.ilike."${pattern}"`, { referencedTable: "request" });
  }
  if (statuses.length) query = query.in("status", statuses.includes("submitted") ? [...statuses, "draft"] : statuses);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<QuoteRow[]>("my quotes", query.abortSignal(signal).overrideTypes<QuoteRow[], { merge: false }>());
  return toPage(rows, toQuote);
}

interface RecordRow extends Omit<ListRow, "items"> {
  created_by: string;
  published_at: string | null;
  categories: string[] | null;
  terms_of_service: string;
  comment: string;
  incoterms: string;
  currency: string;
  min_shelf_life_months: number;
  strict_min_shelf_life: boolean;
  delivery_date: string;
  visibility_scope: RxRfqVisibilityScope;
  awarded_vendor_id: string | null;
  award_date: string | null;
  removed_reason: string | null;
  items: {
    id: string;
    quantity: number | string;
    uom: string;
    allow_alternatives: boolean;
    comment: string | null;
    product_id: string;
    product: { name: string } | null;
  }[];
  rules: {
    id: string;
    rule_type: RxRfqVisibilityRuleType;
    region: string | null;
    facility_type: string | null;
    facility_id: string | null;
    facility: { name: string } | null;
  }[];
}

const RECORD_COLUMNS = `${OWN_COLUMNS}, created_by, published_at, categories, terms_of_service, comment, incoterms, currency, min_shelf_life_months, strict_min_shelf_life, delivery_date, visibility_scope, awarded_vendor_id, award_date, removed_reason, facility:facilities!facility_id(name, location), items:rxrfq_items(id, quantity, uom, allow_alternatives, comment, product_id, product:products(name)), rules:rxrfq_visibility_rules(id, rule_type, region, facility_type, facility_id, facility:facilities!facility_id(name))`;

export function toRecord({ items, rules, ...row }: RecordRow): RxRfqRecord {
  const listItem = toListItem({ ...row, items: [{ count: items.length }] });
  const description = row.description.trim();
  return {
    ...listItem,
    createdBy: row.created_by,
    publishedAt: row.published_at,
    about: description && description !== listItem.title ? description : null,
    categories: row.categories ?? [],
    terms: row.terms_of_service.trim(),
    note: row.comment.trim(),
    incoterms: row.incoterms,
    currency: row.currency,
    minShelfLifeMonths: row.min_shelf_life_months,
    isShelfLifeStrict: row.strict_min_shelf_life,
    deliveryDate: row.delivery_date,
    scope: row.visibility_scope,
    rules: rules.map((rule) => ({
      id: rule.id,
      type: rule.rule_type,
      value: rule.region ?? rule.facility_type ?? rule.facility?.name ?? "Facility not available",
      facilityId: rule.facility_id,
    })),
    items: items.map((item) => ({
      id: item.id,
      medicineId: item.product_id,
      name: item.product?.name ?? "Medicine not in the catalog",
      quantity: Number(item.quantity),
      unit: item.uom,
      allowsAlternatives: item.allow_alternatives,
      comment: item.comment,
    })),
    awardedQuoteId: row.awarded_vendor_id,
    awardedAt: row.award_date,
    removedReason: row.removed_reason,
  };
}

export async function fetchRxRfq(id: string, signal: AbortSignal): Promise<RxRfqRecord> {
  const row = await run<RecordRow>(
    "one request",
    supabase
      .from("rxrfqs")
      .select(RECORD_COLUMNS)
      .eq("id", id)
      .is("deleted_at", null)
      .abortSignal(signal)
      .single()
      .overrideTypes<RecordRow, { merge: false }>(),
  );
  return toRecord(row);
}

/**
 * The quotes on one request, lowest first. The database gives everyone only what they may
 * see: all of them to whoever asked, and their own to a supplier.
 */
export async function fetchQuotes(requestId: string, signal: AbortSignal): Promise<QuoteListItem[]> {
  const rows = await run<QuoteRow[]>(
    "quotes on a request",
    supabase
      .from("rxrfq_responses")
      .select(QUOTE_COLUMNS)
      .eq("rxrfq_id", requestId)
      .not("submitted_at", "is", null)
      .eq("is_removed", false)
      .order("grand_total")
      .abortSignal(signal)
      .overrideTypes<QuoteRow[], { merge: false }>(),
  );
  return rows.map(toQuote);
}

// --- Changing --------------------------------------------------------------------------

/**
 * Saves a change to one request. The database answers "nothing changed" without an error
 * when someone isn't allowed to, so an empty answer counts as a refusal.
 */
async function change(label: string, id: string, values: Record<string, unknown>, onlyIf?: RxRfqStatusType): Promise<void> {
  let update = supabase.from("rxrfqs").update(values).eq("id", id);
  if (onlyIf) update = update.eq("status", onlyIf);
  const rows = await run<{ id: string }[]>(label, update.select("id"));
  if (!rows.length) throw new AppError("not-allowed", `${label}: no row changed`);
}

export async function setStatus(
  request: Pick<RxRfqRecord, "id" | "publishedAt">,
  status: "published" | "closed" | "cancelled",
): Promise<void> {
  const isFirstTime = status === "published" && !request.publishedAt;
  await change(`request ${status}`, request.id, {
    status,
    ...(isFirstTime ? { published_at: new Date().toISOString() } : {}),
  });
}

/** Also opens an expired or closed request again. A draft stays a draft. */
export async function extendDeadline(request: Pick<RxRfqRecord, "id" | "status">, deadline: Date): Promise<void> {
  await change("extend deadline", request.id, {
    submission_deadline: deadline.toISOString(),
    ...(request.status === "draft" ? {} : { status: "published" }),
  });
}

/**
 * Saves a draft with its items and limits. The phone chooses the ids, so saving again after
 * a dropped connection finishes the same draft instead of making a second one. New rows go
 * in before old ones come out, so nothing is lost when it stops halfway.
 */
export async function saveDraft(draft: Draft, userId: string, isNew: boolean): Promise<void> {
  const values = {
    facility_id: draft.facilityId,
    description: draft.title.trim(),
    categories: draft.categories,
    terms_of_service: draft.terms.trim(),
    incoterms: draft.incoterms,
    currency: draft.currency,
    submission_deadline: draft.deadline.toISOString(),
    min_shelf_life_months: draft.minShelfLifeMonths,
    strict_min_shelf_life: draft.isShelfLifeStrict,
    delivery_date: draft.deliveryDate.toISOString(),
    comment: draft.note.trim(),
    visibility_scope: draft.scope,
    product_count: draft.items.length,
  };
  const update = () => change("save draft", draft.id, values, "draft");
  if (isNew) {
    try {
      await run(
        "new draft",
        supabase
          .from("rxrfqs")
          .insert({ ...values, id: draft.id, code: `RFQ-${Date.now()}`, created_by: userId, status: "draft" }),
      );
    } catch (error) {
      // It did arrive the first time; only the answer was lost.
      if (!(error instanceof AppError) || !error.detail.includes("rxrfqs_pkey")) throw error;
      await update();
    }
  } else {
    await update();
  }

  await replaceRows(
    "rxrfq_items",
    "rxrfq_id",
    draft.id,
    draft.items.map((item) => ({
      id: item.id,
      rxrfq_id: draft.id,
      product_id: item.medicineId,
      quantity: item.quantity ?? 0,
      uom: item.unit.trim(),
      allow_alternatives: item.allowsAlternatives,
      comment: item.note.trim() || null,
    })),
  );
  await replaceRows(
    "rxrfq_visibility_rules",
    "rxrfq_id",
    draft.id,
    (draft.scope === "Restricted" ? draft.rules : []).map((rule) => ({
      id: rule.id,
      rxrfq_id: draft.id,
      rule_type: rule.type,
      region: rule.type === "Region" ? rule.value : null,
      facility_type: rule.type === "Facility Type" ? rule.value : null,
      facility_id: rule.facilityId,
    })),
  );
}

/** The rows that belong to one record, as they are now. New ones go in before old ones come out. */
export async function replaceRows(table: string, parentColumn: string, parentId: string, rows: { id: string }[]) {
  if (rows.length) await run(`save ${table}`, supabase.from(table).upsert(rows));
  let old = supabase.from(table).delete().eq(parentColumn, parentId);
  if (rows.length) old = old.not("id", "in", `(${rows.map((row) => row.id).join(",")})`);
  await run(`clean up ${table}`, old);
}

export const rxRfqKeys = {
  all: ["rxrfqs"] as const,
  market: (text: string, filters: MarketFilters) => [...rxRfqKeys.all, "market", text, filters] as const,
  requests: (mine: Mine, text: string, statuses: string[]) => [...rxRfqKeys.all, "mine", mine, text, statuses] as const,
  myQuotes: (mine: Mine, text: string, statuses: string[]) =>
    [...rxRfqKeys.all, "my-quotes", mine, text, statuses] as const,
  one: (id: string) => [...rxRfqKeys.all, "one", id] as const,
  quotes: (id: string) => [...rxRfqKeys.all, "quotes", id] as const,
};
