import type { Mine } from "@/features/auth/mine";
import { changeRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { OWN_QUOTE_COLUMNS, toQuote, type QuoteListItem, type QuoteRow } from "../api";
import type { RxRfqAdditionalCostType } from "../types/rxrfqs.types";

export interface QuotedItem {
  id: string;
  requestItemId: string;
  medicine: string;
  /** What the supplier called it. Empty in quotes of the previous app without a price list. */
  offer: string | null;
  quantity: number;
  rate: number;
  amount: number;
  isAlternative: boolean;
  note: string | null;
}

export interface QuotedCost {
  id: string;
  type: RxRfqAdditionalCostType;
  label: string;
  amount: number;
  isRequired: boolean;
}

/** A quote with everything in it. */
export interface QuoteRecord extends QuoteListItem {
  isVerified: boolean;
  vendorLocation: string;
  payment: string;
  incoterms: string;
  note: string;
  itemsTotal: number;
  items: QuotedItem[];
  costs: QuotedCost[];
}

type Amount = number | string;

interface FullRow extends Omit<QuoteRow, "items" | "vendor"> {
  vendor: { name: string; location: string | null; kyc_status: string } | null;
  payment_terms: string;
  incoterms: string;
  vendor_comment: string | null;
  total_items_amount: Amount;
  items: {
    id: string;
    rfq_item_id: string;
    quantity: Amount;
    rate: Amount;
    amount: Amount;
    offered_alternative: boolean;
    alternative_product_details: string | null;
    comment: string | null;
    facility_item_name: string | null;
    product: { name: string } | null;
  }[];
  costs: { id: string; cost_type: RxRfqAdditionalCostType; description: string; amount: Amount; is_required: boolean }[];
}

const FULL_COLUMNS = `${OWN_QUOTE_COLUMNS}, payment_terms, incoterms, vendor_comment, total_items_amount, vendor:facilities!vendor_facility_id(name, location, kyc_status), items:rxrfq_response_items(id, rfq_item_id, quantity, rate, amount, offered_alternative, alternative_product_details, comment, facility_item_name, product:products(name)), costs:rxrfq_additional_costs(id, cost_type, description, amount, is_required)`;

export function toQuoteRecord({ items, costs, ...row }: FullRow): QuoteRecord {
  return {
    ...toQuote({ ...row, items: [{ count: items.length }] }),
    isVerified: row.vendor?.kyc_status === "verified",
    vendorLocation: row.vendor?.location ?? "",
    payment: row.payment_terms.trim(),
    incoterms: row.incoterms,
    note: row.vendor_comment?.trim() ?? "",
    itemsTotal: Number(row.total_items_amount),
    items: items.map((item) => ({
      id: item.id,
      requestItemId: item.rfq_item_id,
      medicine: item.product?.name ?? "Medicine not in the catalog",
      offer: item.alternative_product_details?.trim() || item.facility_item_name?.trim() || null,
      quantity: Number(item.quantity),
      rate: Number(item.rate),
      amount: Number(item.amount),
      isAlternative: item.offered_alternative,
      note: item.comment?.trim() || null,
    })),
    costs: costs.map((cost) => ({
      id: cost.id,
      type: cost.cost_type,
      label: cost.description,
      amount: Number(cost.amount),
      isRequired: cost.is_required,
    })),
  };
}

/**
 * The quotes on one request, lowest first. The database gives everyone only what they may
 * see: all of them to whoever asked, and their own to a supplier.
 */
export async function fetchQuotes(requestId: string, signal: AbortSignal): Promise<QuoteRecord[]> {
  const rows = await run<FullRow[]>(
    "quotes on a request",
    supabase
      .from("rxrfq_responses")
      .select(FULL_COLUMNS)
      .eq("rxrfq_id", requestId)
      .not("submitted_at", "is", null)
      .eq("is_removed", false)
      .order("grand_total")
      .abortSignal(signal)
      .overrideTypes<FullRow[], { merge: false }>(),
  );
  return rows.map(toQuoteRecord);
}

export async function fetchQuote(id: string, signal: AbortSignal): Promise<QuoteRecord> {
  const row = await run<FullRow>(
    "one quote",
    supabase
      .from("rxrfq_responses")
      .select(FULL_COLUMNS)
      .eq("id", id)
      .abortSignal(signal)
      .single()
      .overrideTypes<FullRow, { merge: false }>(),
  );
  return toQuoteRecord(row);
}

interface AwardRow {
  awarded_vendor_id: string | null;
  quotes: { id: string; vendor_facility_id: string }[];
}

/** How often each supplier won before with this person's facilities. */
export async function fetchPastAwards({ facilityIds }: Mine, signal: AbortSignal): Promise<Record<string, number>> {
  if (!facilityIds.length) return {};
  const rows = await run<AwardRow[]>(
    "past awards",
    supabase
      .from("rxrfqs")
      .select("awarded_vendor_id, quotes:rxrfq_responses!rxrfq_id(id, vendor_facility_id)")
      .in("facility_id", facilityIds)
      .eq("status", "awarded")
      .is("deleted_at", null)
      .order("award_date", { ascending: false })
      .limit(200)
      .abortSignal(signal)
      .overrideTypes<AwardRow[], { merge: false }>(),
  );
  const wins: Record<string, number> = {};
  for (const row of rows) {
    // Despite its name the column holds the quote that won, not the supplier.
    const vendor = row.quotes.find((quote) => quote.id === row.awarded_vendor_id)?.vendor_facility_id;
    if (vendor) wins[vendor] = (wins[vendor] ?? 0) + 1;
  }
  return wins;
}

/**
 * Awards a request to one quote. The server tells the winner. Refused when it was awarded or
 * cancelled in the meantime, by a colleague for example.
 */
export async function awardQuote(requestId: string, quoteId: string): Promise<void> {
  await changeRow(
    "rxrfqs",
    "award",
    requestId,
    { status: "awarded", awarded_vendor_id: quoteId, award_date: new Date().toISOString() },
    ["published", "expired", "closed"],
  );
  // So every supplier finds the outcome in My quotes. The award stands without it.
  const quotes = () => supabase.from("rxrfq_responses");
  await Promise.all([
    run("mark the winner", quotes().update({ status: "accepted" }).eq("id", quoteId)),
    run(
      "mark the others",
      quotes().update({ status: "rejected" }).eq("rxrfq_id", requestId).neq("id", quoteId).not("submitted_at", "is", null),
    ),
  ]).catch(() => {});
}
