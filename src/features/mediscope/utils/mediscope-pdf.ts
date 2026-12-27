import { box, fact } from "@/features/rxrfqs/utils/request-pdf";
import { escapeHtml } from "@/features/rxrfqs/utils/rxrfq-pdf";
import { statusWord } from "@/shared/ui/status-words";
import { formatCurrency } from "@/shared/utils/format";
import { formatDate, formatDateTime } from "@/shared/utils/format-date";
import { wrapPdfDocument } from "@/shared/utils/pdf-template";
import type { Answer, SearchRecord } from "../api";

/** One search on paper. The answers are only passed for the people who asked. */
export function searchHtml(search: SearchRecord, answers?: Answer[]): string {
  const rows = answers
    ?.map(
      (answer) =>
        `<tr><td>${escapeHtml(answer.facilityName)}</td><td>${answer.availability === "full" ? "All of it" : "Some of it"}</td><td>${escapeHtml(answer.place)}</td><td class="num">${escapeHtml(formatCurrency(answer.price, answer.currency))}</td></tr>`,
    )
    .join("");
  return wrapPdfDocument(
    `
    <h1>${escapeHtml(search.product)}</h1>
    <div class="subtitle">${escapeHtml(search.code)} · ${escapeHtml(statusWord("mediscope", search.status).label)}</div>
    <h2>Details</h2>
    <div class="info-grid">
      ${fact("Facility", search.facilityName)}
      ${fact("Location", search.facilityLocation)}
      ${fact("Posted", search.publishedAt ? formatDate(search.publishedAt) : "")}
      ${fact("Closes", formatDateTime(search.deadline))}
    </div>
    ${box("What they wrote", search.note)}
    ${
      answers
        ? `<h2>Answers (${answers.length})</h2>${
            rows
              ? `<table><thead><tr><th>Facility</th><th>Has</th><th>Where</th><th class="num">Price</th></tr></thead><tbody>${rows}</tbody></table>`
              : `<div class="comment-box">No answers yet.</div>`
          }`
        : ""
    }`,
    "MediScope",
  );
}
