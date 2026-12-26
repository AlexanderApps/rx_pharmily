import { formatAmount } from "@/shared/utils/format";
import { formatDate, formatDateTime } from "@/shared/utils/format-date";
import { wrapPdfDocument } from "@/shared/utils/pdf-template";
import { statusWord } from "@/shared/ui/status-words";
import type { QuoteListItem, RxRfqRecord } from "../api";
import { escapeHtml } from "./rxrfq-pdf";

export const fact = (label: string, value: string) =>
  `<div class="info-item"><div class="info-label">${label}</div><div class="info-value">${escapeHtml(value || "-")}</div></div>`;

export const box = (title: string, text: string) =>
  text ? `<h2>${title}</h2><div class="comment-box">${escapeHtml(text)}</div>` : "";

/** One request on paper. The quotes are only passed for the people who asked. */
export function requestHtml(request: RxRfqRecord, quotes?: QuoteListItem[]): string {
  const items = request.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.name)}</td><td class="num">${item.quantity}</td><td>${escapeHtml(item.unit)}</td><td>${item.allowsAlternatives ? "Yes" : "No"}</td></tr>`,
    )
    .join("");
  const quoteRows = quotes
    ?.map(
      (quote) =>
        `<tr><td>${escapeHtml(quote.vendorName)}</td><td class="num">${quote.itemCount}</td><td class="num">${formatDate(quote.deliveryDate)}</td><td class="num">${escapeHtml(quote.currency)} ${formatAmount(quote.total)}</td></tr>`,
    )
    .join("");

  return wrapPdfDocument(
    `
    <h1>${escapeHtml(request.title)}</h1>
    <div class="subtitle">${escapeHtml(request.code)} · ${escapeHtml(statusWord("rxrfq", request.status).label)}</div>
    <h2>Details</h2>
    <div class="info-grid">
      ${fact("Facility", request.facilityName)}
      ${fact("Quotes due", formatDateTime(request.deadline))}
      ${fact("Delivery", formatDate(request.deliveryDate))}
      ${fact("Shelf life", `${request.minShelfLifeMonths} months or more`)}
      ${fact("Currency", request.currency)}
      ${fact("Incoterms", request.incoterms)}
    </div>
    ${box("About", request.about ?? "")}
    <h2>Items (${request.items.length})</h2>
    <table>
      <thead><tr><th>Medicine</th><th class="num">Quantity</th><th>Unit</th><th>Alternatives</th></tr></thead>
      <tbody>${items}</tbody>
    </table>
    ${
      quotes
        ? `<h2>Quotes (${quotes.length})</h2>${
            quoteRows
              ? `<table><thead><tr><th>Supplier</th><th class="num">Items</th><th class="num">Delivery</th><th class="num">Total</th></tr></thead><tbody>${quoteRows}</tbody></table>`
              : `<div class="comment-box">No quotes yet.</div>`
          }`
        : ""
    }
    ${box("Terms", request.terms)}
    ${box("Note to suppliers", request.note)}`,
    "RxRFQ",
  );
}
