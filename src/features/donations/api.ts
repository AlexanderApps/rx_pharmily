import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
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
import { addRow, changeRow, PartlySent, replaceRows } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { softDeleteContent } from "@/lib/soft-delete";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";
import type { ClaimDraft } from "./claim/claim-draft";
import type { Draft } from "./draft";
import type { DonationResponseStatus, DonationStatus } from "./types/donation.types";
import { storedAs, toCategoryNames } from "./utils/donation-categories";

/** One thing in a donation. */
export interface Item {
  id: string;
  product: string;
  /** What is left of it. */
  quantity: number;
  unit: string | null;
  batch: string | null;
  /** "2027-03-31" */
  expires: string;
  /** Whoever posted it said they looked at the pack. */
  isChecked: boolean;
  /** Not taken back or all given away. */
  isActive: boolean;
  isCustomProduct: boolean;
}

/** One thing anyone can ask for now. */
export interface AvailableItem {
  id: string;
  donationId: string;
  product: string;
  quantity: number;
  unit: string | null;
  expires: string;
  facilityId: string;
  facilityName: string;
  facilityLocation: string;
  /** When the donation was posted. */
  createdAt: string;
}

interface Summary {
  id: string;
  code: string;
  status: DonationStatus;
  createdAt: string;
  isRemoved: boolean;
  items: Item[];
}

/** One of my own in the list. */
export interface MyDonation extends Summary {
  waiting: number;
  approved: number;
}

export interface Donation extends Summary {
  createdBy: string;
  facilityId: string;
  facilityName: string;
  facilityLocation: string;
  categories: string[];
  note: string;
  /** How they get it: "Collection only". */
  terms: string;
  scope: AudienceScope;
  rules: AudienceRule[];
  removedReason: string | null;
}

export interface ClaimItem {
  id: string;
  itemId: string;
  product: string;
  quantity: number;
  unit: string | null;
}

export interface Claim {
  id: string;
  donationId: string;
  createdBy: string;
  createdAt: string;
  facilityId: string;
  facilityName: string;
  facilityLocation: string;
  status: DonationResponseStatus;
  note: string;
  items: ClaimItem[];
  isRemoved: boolean;
}

/** One of my own claims, with the donation it was for. */
export interface MyClaim extends Claim {
  /** Missing when the database doesn't show the donation to this person any more. */
  donation: { code: string; terms: string; facilityName: string; facilityLocation: string } | null;
}

/** Can still be asked for: some is left, and it isn't past its date. */
export const isAvailable = (item: Item, now = new Date()): boolean =>
  item.isActive && item.quantity > 0 && !dayjs(item.expires).isBefore(now, "day");

/** "Amoxicillin 500 mg caps and 2 more" */
export function titleOf(products: string[], code: string): string {
  if (!products.length) return code;
  return products.length === 1 ? products[0] : `${products[0]} and ${products.length - 1} more`;
}

/** Named after what is left, or after everything once nothing is. */
export function donationTitle({ items, code }: Pick<Summary, "items" | "code">): string {
  const left = items.filter((item) => isAvailable(item));
  return titleOf((left.length ? left : items).map((item) => item.product), code);
}

/** What came of it, and whether something waits for an answer. */
export function outcomeOf({ waiting, approved, status }: Pick<MyDonation, "waiting" | "approved" | "status">): string {
  const claims = (count: number) => `${count} ${count === 1 ? "claim" : "claims"}`;
  if (waiting) return `${claims(waiting)} waiting`;
  if (status === "hidden") return "Hidden from others";
  return approved ? `${claims(approved)} approved` : "No claims yet";
}

// --- Reading ---------------------------------------------------------------------------

interface ItemRow {
  id: string;
  product: string;
  quantity: number | string;
  uom: string | null;
  batch: string | null;
  expiry_date: string;
  status: boolean;
  is_active: boolean;
  is_custom_product: boolean;
}

const ITEM_COLUMNS = "id, product, quantity, uom, batch, expiry_date, status, is_active, is_custom_product";
const NO_FACILITY = "Facility not available";

export const toItem = (row: ItemRow): Item => ({
  id: row.id,
  product: row.product,
  quantity: Number(row.quantity),
  unit: row.uom,
  batch: row.batch,
  expires: row.expiry_date,
  isChecked: row.status,
  isActive: row.is_active,
  isCustomProduct: row.is_custom_product,
});

const byDate = (items: Item[]) => items.sort((a, b) => a.expires.localeCompare(b.expires));

interface Found {
  /** For the database. */
  filter: string;
  /** What was typed, to pick the right things out of a donation. */
  words: string;
}

/** Looks at the products, the code and the facility. Two of those are other tables, so they go first. */
async function find(text: string, signal: AbortSignal): Promise<Found | null> {
  const pattern = searchPattern(text);
  if (!pattern) return null;
  const [facilities, items] = await Promise.all([
    run<{ id: string }[]>(
      "facilities found",
      supabase
        .from("facilities")
        .select("id")
        .or(`name.ilike."${pattern}",location.ilike."${pattern}"`)
        .limit(100)
        .abortSignal(signal),
    ),
    run<{ donation_id: string }[]>(
      "products found",
      supabase.from("donation_items").select("donation_id").ilike("product", pattern).limit(200).abortSignal(signal),
    ),
  ]);
  const donations = [...new Set(items.map((item) => item.donation_id))];
  return {
    words: pattern.slice(1, -1).toLowerCase(),
    filter: [
      `code.ilike."${pattern}"`,
      ...(facilities.length ? [`facility_id.in.(${facilities.map((one) => one.id).join(",")})`] : []),
      ...(donations.length ? [`id.in.(${donations.join(",")})`] : []),
    ].join(","),
  };
}

export interface AvailableFilters {
  /** At least this many months left. */
  months: number;
  regions: string[];
  categories: string[];
}

interface AvailableRow {
  id: string;
  code: string;
  created_at: string;
  facility_id: string;
  facility: { name: string; location: string | null } | null;
  items: Pick<ItemRow, "id" | "product" | "quantity" | "uom" | "expiry_date">[];
}

/** The things in one donation, or only those that were searched for when it is a product that matched. */
export function toAvailable(row: AvailableRow, words?: string): AvailableItem[] {
  const isIn = (text: string | null | undefined) => !!words && !!text?.toLowerCase().includes(words);
  const isWhole = !words || isIn(row.code) || isIn(row.facility?.name) || isIn(row.facility?.location);
  return row.items
    .filter((item) => isWhole || isIn(item.product))
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
    .map((item) => ({
      id: item.id,
      donationId: row.id,
      product: item.product,
      quantity: Number(item.quantity),
      unit: item.uom,
      expires: item.expiry_date,
      facilityId: row.facility_id,
      facilityName: row.facility?.name ?? NO_FACILITY,
      facilityLocation: row.facility?.location ?? "",
      createdAt: row.created_at,
    }));
}

function availableQuery({ months, regions, categories }: AvailableFilters, found: Found | null, signal: AbortSignal) {
  let query = supabase
    .from("donations")
    .select(
      `id, code, created_at, facility_id, facility:facilities!facility_id${regions.length ? "!inner" : ""}(name, location), items:donation_items!inner(id, product, quantity, uom, expiry_date)`,
    )
    .eq("status", "opened")
    .eq("is_active", true)
    .eq("is_removed", false)
    .is("deleted_at", null)
    .eq("items.is_active", true)
    .gt("items.quantity", 0)
    .gte("items.expiry_date", dayjs().add(months, "month").format("YYYY-MM-DD"));
  if (regions.length) query = query.in("facility.region", regions);
  if (categories.length) query = query.overlaps("categories", storedAs(categories));
  if (found) query = query.or(found.filter);
  return query.abortSignal(signal);
}

/** Everything that can be asked for. The donations come newest first, 30 at a time, with all that is in them. */
export async function fetchAvailable(
  text: string,
  filters: AvailableFilters,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<AvailableItem>> {
  const found = await find(text, signal);
  let query = availableQuery(filters, found, signal)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<AvailableRow[]>("donations", query.overrideTypes<AvailableRow[], { merge: false }>());
  const page = toPage(rows, (row) => toAvailable(row, found?.words));
  return { ...page, items: page.items.flat() };
}

export interface Place {
  facilityName: string;
  latitude: number;
  longitude: number;
}

/** Where this person's facility is, to put the nearest first. Null when nobody has set it. */
export async function fetchMyPlace(facilityIds: string[], signal: AbortSignal): Promise<Place | null> {
  const rows = await run<{ name: string; latitude: number | null; longitude: number | null }[]>(
    "where my facility is",
    supabase
      .from("facilities")
      .select("name, latitude, longitude")
      .in("id", facilityIds)
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .order("name")
      .limit(1)
      .abortSignal(signal),
  );
  const [row] = rows;
  return row?.latitude != null && row.longitude != null
    ? { facilityName: row.name, latitude: row.latitude, longitude: row.longitude }
    : null;
}

/**
 * The same, nearest first. The database gives the order of all donations, and the open ones
 * among them are loaded 30 at a time. The cursor holds how far that list was read.
 */
export async function fetchNearest(
  text: string,
  filters: AvailableFilters,
  place: Place,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<AvailableItem>> {
  const [found, near] = await Promise.all([
    find(text, signal),
    run<{ id: string }[]>(
      "donations by distance",
      supabase
        .rpc("nearby_donations", { user_lat: place.latitude, user_lng: place.longitude })
        .abortSignal(signal),
    ),
  ]);
  let start = Number(cursor?.id ?? 0);
  while (start < near.length) {
    const ids = near.slice(start, start + PAGE_SIZE).map((one) => one.id);
    start += PAGE_SIZE;
    const rows = await run<AvailableRow[]>(
      "nearest donations",
      availableQuery(filters, found, signal).in("id", ids).overrideTypes<AvailableRow[], { merge: false }>(),
    );
    // A part without any open donation would look like the end of the list.
    if (!rows.length) continue;
    const items = rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)).flatMap((row) => toAvailable(row, found?.words));
    return { items, next: start < near.length ? { createdAt: "", id: String(start) } : null };
  }
  return { items: [], next: null };
}

interface SummaryRow {
  id: string;
  code: string;
  status: DonationStatus;
  created_at: string;
  is_removed: boolean | null;
  items: ItemRow[];
}

const SUMMARY_COLUMNS = `id, code, status, created_at, is_removed, items:donation_items(${ITEM_COLUMNS})`;

const toSummary = (row: SummaryRow): Summary => ({
  id: row.id,
  code: row.code,
  status: row.status,
  createdAt: row.created_at,
  isRemoved: !!row.is_removed,
  items: byDate(row.items.map(toItem)),
});

/** One in a list, with who gives it. */
export interface DonationListItem extends Summary {
  facilityName: string;
  facilityLocation: string;
}

/** The ones with these ids that this person may see, in no order. */
export async function fetchDonationsById(ids: string[], signal: AbortSignal): Promise<DonationListItem[]> {
  type Row = SummaryRow & { facility: { name: string; location: string | null } | null };
  const rows = await run<Row[]>(
    "donations by id",
    supabase
      .from("donations")
      .select(`${SUMMARY_COLUMNS}, facility:facilities!facility_id(name, location)`)
      .in("id", ids)
      .is("deleted_at", null)
      .abortSignal(signal)
      .overrideTypes<Row[], { merge: false }>(),
  );
  return rows.map((row) => ({
    ...toSummary(row),
    facilityName: row.facility?.name ?? NO_FACILITY,
    facilityLocation: row.facility?.location ?? "",
  }));
}

interface MyDonationRow extends SummaryRow {
  claims: { status: DonationResponseStatus }[];
}

export const toMyDonation = ({ claims, ...row }: MyDonationRow): MyDonation => ({
  ...toSummary(row),
  waiting: claims.filter((claim) => claim.status === "pending").length,
  approved: claims.filter((claim) => claim.status === "approved").length,
});

/** What this person and their facilities gave, whatever became of it. */
export async function fetchMyDonations(
  mine: Mine,
  text: string,
  statuses: DonationStatus[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<MyDonation>> {
  const found = await find(text, signal);
  let query = supabase
    .from("donations")
    .select(`${SUMMARY_COLUMNS}, claims:donation_responses(status)`)
    .or(mineFilter(mine, "facility_id"))
    .eq("claims.is_removed", false)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (statuses.length) query = query.in("status", statuses);
  if (found) query = query.or(found.filter);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<MyDonationRow[]>(
    "my donations",
    query.abortSignal(signal).overrideTypes<MyDonationRow[], { merge: false }>(),
  );
  return toPage(rows, toMyDonation);
}

interface DonationRow extends SummaryRow {
  created_by: string;
  facility_id: string;
  categories: string[] | null;
  comment: string;
  terms_of_service: string;
  visibility_scope: AudienceScope;
  removed_reason: string | null;
  facility: { name: string; location: string | null } | null;
  rules: AudienceRow[];
}

const DONATION_COLUMNS = `${SUMMARY_COLUMNS}, created_by, facility_id, categories, comment, terms_of_service, visibility_scope, removed_reason, facility:facilities!facility_id(name, location), rules:donation_visibility_rules(${AUDIENCE_COLUMNS})`;

export const toDonation = (row: DonationRow): Donation => ({
  ...toSummary(row),
  createdBy: row.created_by,
  facilityId: row.facility_id,
  facilityName: row.facility?.name ?? NO_FACILITY,
  facilityLocation: row.facility?.location ?? "",
  categories: toCategoryNames(row.categories),
  note: row.comment.trim(),
  terms: row.terms_of_service.trim(),
  scope: row.visibility_scope,
  rules: row.rules.map(toAudienceRule),
  removedReason: row.removed_reason,
});

export async function fetchDonation(id: string, signal?: AbortSignal): Promise<Donation> {
  let query = supabase.from("donations").select(DONATION_COLUMNS).eq("id", id).is("deleted_at", null);
  if (signal) query = query.abortSignal(signal);
  return toDonation(await run<DonationRow>("one donation", query.single().overrideTypes<DonationRow, { merge: false }>()));
}

interface ClaimRow {
  id: string;
  donation_id: string;
  created_by: string;
  created_at: string;
  responder_facility_id: string;
  status: DonationResponseStatus;
  comment: string | null;
  is_removed: boolean | null;
  facility: { name: string; location: string | null } | null;
  items: {
    id: string;
    donation_item_id: string;
    product: string;
    requested_quantity: number | string;
    item: { uom: string | null } | null;
  }[];
  donation?: {
    code: string;
    terms_of_service: string;
    facility: { name: string; location: string | null } | null;
  } | null;
}

const CLAIM_COLUMNS =
  "id, donation_id, created_by, created_at, responder_facility_id, status, comment, is_removed, facility:facilities!responder_facility_id(name, location), items:donation_response_items(id, donation_item_id, product, requested_quantity, item:donation_items(uom))";
const claimedFrom = (join = "") =>
  `${CLAIM_COLUMNS}, donation:donations!donation_id${join}(code, terms_of_service, facility:facilities!facility_id(name, location))`;

export const toClaim = (row: ClaimRow): Claim => ({
  id: row.id,
  donationId: row.donation_id,
  createdBy: row.created_by,
  createdAt: row.created_at,
  facilityId: row.responder_facility_id,
  facilityName: row.facility?.name ?? NO_FACILITY,
  facilityLocation: row.facility?.location ?? "",
  status: row.status,
  note: row.comment?.trim() ?? "",
  isRemoved: !!row.is_removed,
  items: row.items.map((item) => ({
    id: item.id,
    itemId: item.donation_item_id,
    product: item.product,
    quantity: Number(item.requested_quantity),
    unit: item.item?.uom ?? null,
  })),
});

export const toMyClaim = (row: ClaimRow): MyClaim => ({
  ...toClaim(row),
  donation: row.donation
    ? {
        code: row.donation.code,
        terms: row.donation.terms_of_service.trim(),
        facilityName: row.donation.facility?.name ?? NO_FACILITY,
        facilityLocation: row.donation.facility?.location ?? "",
      }
    : null,
});

/** All claims for whoever gives it, and only their own for everyone else. Newest first. */
export async function fetchClaims(donationId: string, signal: AbortSignal): Promise<Claim[]> {
  const rows = await run<ClaimRow[]>(
    "claims",
    supabase
      .from("donation_responses")
      .select(CLAIM_COLUMNS)
      .eq("donation_id", donationId)
      .eq("is_removed", false)
      .order("created_at", { ascending: false })
      .abortSignal(signal)
      .overrideTypes<ClaimRow[], { merge: false }>(),
  );
  return rows.map(toClaim);
}

/** What this person and their facilities asked for, newest first. */
export async function fetchMyClaims(
  mine: Mine,
  text: string,
  statuses: DonationResponseStatus[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<MyClaim>> {
  const pattern = searchPattern(text);
  let query = supabase
    .from("donation_responses")
    // Searching looks at what was asked for. The items are joined twice, so that all of them still show.
    .select(`${claimedFrom()}${pattern ? ", asked:donation_response_items!inner(id)" : ""}`)
    .or(mineFilter(mine, "responder_facility_id"))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (pattern) query = query.ilike("asked.product", pattern);
  if (statuses.length) query = query.in("status", statuses);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<ClaimRow[]>("my claims", query.abortSignal(signal).overrideTypes<ClaimRow[], { merge: false }>());
  return toPage(rows, toMyClaim);
}

export async function fetchClaim(id: string, signal: AbortSignal): Promise<MyClaim> {
  const row = await run<ClaimRow>(
    "one claim",
    supabase
      .from("donation_responses")
      .select(claimedFrom())
      .eq("id", id)
      .abortSignal(signal)
      .single()
      .overrideTypes<ClaimRow, { merge: false }>(),
  );
  return toMyClaim(row);
}

export const donationKeys = {
  all: ["donations"] as const,
  available: (text: string, filters: AvailableFilters, place: Place | null) =>
    [...donationKeys.all, "available", text, filters, place] as const,
  mine: (mine: Mine, text: string, statuses: string[]) => [...donationKeys.all, "mine", mine, text, statuses] as const,
  myClaims: (mine: Mine, text: string, statuses: string[]) =>
    [...donationKeys.all, "my-claims", mine, text, statuses] as const,
  one: (id: string) => [...donationKeys.all, "one", id] as const,
  claims: (id: string) => [...donationKeys.all, "claims", id] as const,
  claim: (id: string) => [...donationKeys.all, "claim", id] as const,
};

export const useDonation = (id: string, refetchOnMount: true | "always" = true) =>
  useQuery({
    queryKey: donationKeys.one(id),
    queryFn: ({ signal }) => fetchDonation(id, signal),
    enabled: !!id,
    refetchOnMount,
  });

export const useClaims = (id: string) =>
  useQuery({ queryKey: donationKeys.claims(id), queryFn: ({ signal }) => fetchClaims(id, signal), enabled: !!id });

export const useClaim = (id: string) =>
  useQuery({ queryKey: donationKeys.claim(id), queryFn: ({ signal }) => fetchClaim(id, signal), enabled: !!id });

// --- Giving ----------------------------------------------------------------------------

export const setStatus = (id: string, status: DonationStatus): Promise<void> =>
  changeRow("donations", `donation ${status}`, id, { status });

/** Hides it for everyone. Only the person who posted it can. */
export async function deleteDonation(id: string): Promise<void> {
  if (!(await softDeleteContent("donation", id))) throw new AppError("other", "donation not deleted");
}

/**
 * Facilities are told the moment a donation arrives, so everything about it follows at once.
 * The ids are made on the device: posting again after a lost connection finishes the same one.
 * Only what changed since `saved` is written, so a claim approved meanwhile keeps its effect.
 */
export async function saveDonation(draft: Draft, saved: Draft | null, userId: string): Promise<void> {
  const values = {
    facility_id: draft.facilityId,
    categories: draft.categories,
    comment: draft.note.trim(),
    terms_of_service: draft.terms.trim(),
    visibility_scope: draft.scope,
  };
  const isAdded =
    !saved &&
    (await addRow("donations", "new donation", {
      ...values,
      id: draft.id,
      code: `DON-${Math.floor(100_000 + Math.random() * 900_000)}`,
      created_by: userId,
      status: "opened",
    }));
  if (!isAdded) await changeRow("donations", "save donation", draft.id, values);
  try {
    await saveContents(draft, saved);
  } catch {
    throw new PartlySent();
  }
}

/** What is in it, and who can see it. */
async function saveContents(draft: Draft, saved: Draft | null): Promise<void> {
  const changed = draft.items.filter((item) => !saved?.items.includes(item));
  if (changed.length) {
    await run(
      "save donated items",
      supabase.from("donation_items").upsert(
        changed.map((item) => ({
          id: item.id,
          donation_id: draft.id,
          product: item.product.trim(),
          quantity: item.quantity ?? 0,
          uom: item.unit.trim() || null,
          batch: item.batch.trim() || null,
          expiry_date: item.expires,
          status: item.isChecked,
          is_active: true,
          is_custom_product: item.isCustomProduct,
        })),
      ),
    );
  }
  // Claims point at the items, so one that is taken back stays in the database, switched off.
  const gone = saved?.items.filter((item) => !draft.items.some((one) => one.id === item.id)) ?? [];
  if (gone.length) {
    await run(
      "take items back",
      supabase
        .from("donation_items")
        .update({ is_active: false })
        .in("id", gone.map((item) => item.id)),
    );
  }
  await replaceRows(
    "donation_visibility_rules",
    "donation_id",
    draft.id,
    audienceRows(draft.scope, draft.rules).map((rule) => ({ ...rule, donation_id: draft.id })),
  );
}

// --- Claiming --------------------------------------------------------------------------

/** Less is left than was asked for. */
export class NotEnough extends Error {
  constructor(readonly product: string) {
    super(product);
  }
}

/** Asked right before, because others may have been given some meanwhile. */
async function checkLeft(donationId: string, asked: { itemId: string; quantity: number; product: string }[]) {
  const donation = await fetchDonation(donationId);
  if (donation.isRemoved) throw new AppError("not-found", "donation taken down");
  for (const { itemId, quantity, product } of asked) {
    const item = donation.items.find((one) => one.id === itemId);
    if (!item || !isAvailable(item) || item.quantity < quantity) throw new NotEnough(product);
  }
  return donation;
}

export async function sendClaim(claim: ClaimDraft, donationId: string, userId: string): Promise<void> {
  const donation = await checkLeft(donationId, claim.items);
  if (donation.status !== "opened") throw new AppError("not-found", "donation closed while claiming");
  await addRow("donation_responses", "send claim", {
    id: claim.id,
    donation_id: donationId,
    responder_facility_id: claim.facilityId,
    comment: claim.note.trim() || null,
    created_by: userId,
  });
  try {
    await replaceRows(
      "donation_response_items",
      "response_id",
      claim.id,
      claim.items.map((item) => ({
        id: item.id,
        response_id: claim.id,
        donation_item_id: item.itemId,
        product: item.product,
        requested_quantity: item.quantity,
      })),
    );
  } catch {
    throw new PartlySent();
  }
}

/** They were told yes, but what is left couldn't be brought up to date. */
export class LeftNotSaved extends Error {}

/** Says yes first, once, and then takes it off what is left. */
export async function approveClaim(claim: Claim): Promise<void> {
  await checkLeft(claim.donationId, claim.items);
  await changeRow("donation_responses", "approve claim", claim.id, { status: "approved" }, ["pending"]);
  try {
    for (const { itemId, quantity } of claim.items) await takeOff(itemId, quantity);
  } catch {
    throw new LeftNotSaved();
  }
}

/** Only when nobody changed it since it was read, or two approvals at once would count as one. */
async function takeOff(itemId: string, quantity: number, triesLeft = 3): Promise<void> {
  const row = await run<{ quantity: number | string }>(
    "what is left",
    supabase.from("donation_items").select("quantity").eq("id", itemId).single(),
  );
  const left = Math.max(0, Number(row.quantity) - quantity);
  const rows = await run<{ id: string }[]>(
    "take off what was given",
    supabase
      .from("donation_items")
      .update({ quantity: left, is_active: left > 0 })
      .eq("id", itemId)
      .eq("quantity", row.quantity)
      .select("id"),
  );
  if (rows.length) return;
  if (triesLeft <= 1) throw new AppError("other", "what is left kept changing");
  await takeOff(itemId, quantity, triesLeft - 1);
}

export const declineClaim = (id: string): Promise<void> =>
  changeRow("donation_responses", "decline claim", id, { status: "rejected" }, ["pending"]);
