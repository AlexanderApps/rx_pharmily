import { AppError } from "@/lib/app-error";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { fetchRxRfq, replaceRows, type RxRfqRecord } from "../api";
import { choicesOf, priceOf, stateOf, totalOf, totalsOf, type QuoteDraft } from "./quote-draft";

/** The quote reached them without all of its items. Sending again finishes it. */
export class PartlySent extends Error {}

/** The database would take a late quote, so whether it is still open is asked right before. */
async function checkOpen(requestId: string): Promise<void> {
  const { status, isRemoved } = await fetchRxRfq(requestId, new AbortController().signal);
  if (status !== "published" || isRemoved) throw new AppError("not-found", "request closed while quoting");
}

/**
 * Sends a quote with its items and costs. Whoever asked is told as soon as the quote itself
 * is saved, and its rows can only follow it. When those don't arrive it throws PartlySent,
 * and the same draft can be sent again: its ids are fixed, so nothing is doubled.
 */
export async function sendQuote(draft: QuoteDraft, request: RxRfqRecord, userId: string): Promise<void> {
  await checkOpen(request.id);
  const totals = totalsOf(draft);
  const values = {
    vendor_facility_id: draft.facilityId,
    status: "submitted",
    submitted_at: new Date().toISOString(),
    quote_valid_until: draft.validUntil,
    estimated_delivery_date: draft.deliveryDate,
    incoterms: draft.incoterms,
    currency: request.currency,
    payment_terms: draft.payment,
    vendor_comment: draft.note.trim() || null,
    total_items_amount: totals.items,
    total_required_costs: totals.required,
    total_optional_costs: totals.optional,
    grand_total: totals.grand,
  };
  try {
    await run(
      "send quote",
      supabase.from("rxrfq_responses").insert({ ...values, id: draft.id, rxrfq_id: request.id, created_by: userId }),
    );
  } catch (error) {
    // Sent before, and stopped halfway or without an answer. This brings it up to date.
    if (!(error instanceof AppError) || !error.detail.includes("rxrfq_responses_pkey")) throw error;
    const rows = await run<{ id: string }[]>(
      "send quote again",
      supabase.from("rxrfq_responses").update(values).eq("id", draft.id).select("id"),
    );
    if (!rows.length) throw new AppError("not-allowed", "send quote again: no row changed");
  }

  try {
    await replaceRows(
      "rxrfq_response_items",
      "response_id",
      draft.id,
      draft.lines
        .filter((line) => stateOf(line) === "priced")
        .map((line) => ({
          id: line.id,
          response_id: draft.id,
          rfq_item_id: line.itemId,
          product_id: request.items.find((item) => item.id === line.itemId)?.medicineId,
          quantity: line.quantity,
          rate: priceOf(line),
          amount: totalOf(line),
          offered_alternative: line.isAlternative,
          alternative_product_details: line.isAlternative ? line.offer.trim() || null : null,
          comment: line.note.trim() || null,
          facility_item_code: line.picked?.code ?? null,
          facility_item_name: line.offer.trim() || null,
          units_per_pack: line.picked?.unitsPerPack ?? null,
          match_confidence: line.picked?.confidence ?? null,
        })),
    );
    await replaceRows(
      "rxrfq_additional_costs",
      "response_id",
      draft.id,
      draft.costs.map((cost) => ({
        id: cost.id,
        response_id: draft.id,
        cost_type: cost.type,
        description: cost.label,
        amount: cost.amount,
        is_required: cost.isRequired,
      })),
    );
  } catch {
    throw new PartlySent();
  }

  const choices = choicesOf(draft, request.items);
  if (choices.length) {
    // Only makes the next quote quicker, so a failure here is nobody's concern.
    await run(
      "remember choices",
      supabase.rpc("record_quote_choices", { p_facility_id: draft.facilityId, p_choices: choices }),
    ).catch(() => {});
  }
}
