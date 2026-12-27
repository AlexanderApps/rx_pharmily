import { box, fact } from "@/features/rxrfqs/utils/request-pdf";
import { escapeHtml } from "@/features/rxrfqs/utils/rxrfq-pdf";
import { statusWord } from "@/shared/ui/status-words";
import { amountText } from "@/shared/utils/amount";
import { formatExpiry, shelfLeft } from "@/shared/utils/expiry";
import { formatDate } from "@/shared/utils/format-date";
import { wrapPdfDocument } from "@/shared/utils/pdf-template";
import { donationTitle, type Donation } from "../api";

/** What is in a donation, on paper. */
export function donationHtml(donation: Donation): string {
  const rows = donation.items
    .filter((item) => item.isActive && item.quantity > 0)
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.product)}</td><td class="num">${escapeHtml(amountText(item.quantity, item.unit))}</td><td>${escapeHtml(item.batch ?? "-")}</td><td>${formatExpiry(item.expires)}, ${shelfLeft(item.expires).label.toLowerCase()}</td></tr>`,
    )
    .join("");
  return wrapPdfDocument(
    `
    <h1>${escapeHtml(donationTitle(donation))}</h1>
    <div class="subtitle">${escapeHtml(donation.code)} · ${escapeHtml(statusWord("donation", donation.status).label)}</div>
    <h2>Details</h2>
    <div class="info-grid">
      ${fact("From", donation.facilityName)}
      ${fact("Where", donation.facilityLocation)}
      ${fact("Posted", formatDate(donation.createdAt))}
      ${fact("Category", donation.categories.join(", "))}
    </div>
    <h2>Left to give</h2>
    ${
      rows
        ? `<table><thead><tr><th>Item</th><th class="num">Left</th><th>Batch</th><th>Expires</th></tr></thead><tbody>${rows}</tbody></table>`
        : `<div class="comment-box">Nothing left.</div>`
    }
    ${box("Note", donation.note)}
    ${box("How to get it", donation.terms)}`,
    "Donation",
  );
}
