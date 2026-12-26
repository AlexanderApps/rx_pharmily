import { formatAmount } from "@/shared/utils/format";
import { formatDate, formatDateTime } from "@/shared/utils/format-date";
import { wrapPdfDocument } from "@/shared/utils/pdf-template";
import type { RxRfqRecord } from "../api";
import { box, fact } from "../utils/request-pdf";
import { escapeHtml } from "../utils/rxrfq-pdf";
import type { QuoteRecord } from "./api";
import { linesOf } from "./quote-view";

/** One quote on paper, for whoever asked and whoever sent it. */
export function quoteHtml(quote: QuoteRecord, request: RxRfqRecord | null): string {
  const items = linesOf(quote, request?.items ?? null)
    .map(({ medicine, item }) => {
      if (!item) return `<tr><td>${escapeHtml(medicine)}</td><td colspan="4">Not offered</td></tr>`;
      const offer = [item.offer ?? medicine, item.isAlternative ? "(alternative)" : "", item.note ? `- ${item.note}` : ""];
      return `<tr><td>${escapeHtml(medicine)}</td><td>${escapeHtml(offer.filter(Boolean).join(" "))}</td><td class="num">${item.quantity}</td><td class="num">${formatAmount(item.rate)}</td><td class="num">${formatAmount(item.amount)}</td></tr>`;
    })
    .join("");
  const costs = quote.costs
    .map(
      (cost) =>
        `<tr><td colspan="4">${escapeHtml(cost.label)}${cost.isRequired ? "" : " (optional)"}</td><td class="num">${formatAmount(cost.amount)}</td></tr>`,
    )
    .join("");

  return wrapPdfDocument(
    `
    <h1>Quote from ${escapeHtml(quote.vendorName)}</h1>
    <div class="subtitle">${escapeHtml(request ? `For ${request.code}, ${request.title}` : "For a request that has closed")}</div>
    <h2>Details</h2>
    <div class="info-grid">
      ${fact("Requested by", request?.facilityName ?? "")}
      ${fact("Sent", quote.submittedAt ? formatDateTime(quote.submittedAt) : "")}
      ${fact("Delivers", formatDate(quote.deliveryDate))}
      ${fact("Valid until", formatDate(quote.validUntil))}
      ${fact("Payment", quote.payment)}
      ${fact("Delivery terms", quote.incoterms)}
    </div>
    <h2>Items</h2>
    <table>
      <thead><tr><th>Asked for</th><th>Offered</th><th class="num">Quantity</th><th class="num">Unit price</th><th class="num">Total, ${escapeHtml(quote.currency)}</th></tr></thead>
      <tbody>${items}${costs}<tr class="total-row"><td colspan="4">Total</td><td class="num">${escapeHtml(quote.currency)} ${formatAmount(quote.total)}</td></tr></tbody>
    </table>
    ${box("Note", quote.note)}`,
    "RxRFQ quote",
  );
}
