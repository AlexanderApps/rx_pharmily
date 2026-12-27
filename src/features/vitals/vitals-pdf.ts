import { escapeHtml } from "@/features/rxrfqs/utils/rxrfq-pdf";
import { formatDateTime } from "@/shared/utils/format-date";
import { wrapPdfDocument } from "@/shared/utils/pdf-template";
import { besideText, fullText, kindOf, type Reading } from "./kinds";

/** One table for each kind, the newest first. It says plainly that nobody has judged the numbers. */
export function vitalsHtml(readings: Reading[], name: string, period: string): string {
  const types = [...new Set(readings.map((reading) => reading.type))];
  const tables = types.map((type) => {
    const rows = readings
      .filter((reading) => reading.type === type)
      .map(
        (reading) =>
          `<tr><td>${formatDateTime(reading.at)}</td><td><strong>${escapeHtml(fullText(reading))}</strong></td><td>${escapeHtml(besideText(reading))}</td><td>${escapeHtml(reading.note)}</td></tr>`,
      )
      .join("");
    const beside = type === "blood_pressure" ? "Pulse" : type === "blood_glucose" ? "Measured" : "";
    return `
      <h2>${kindOf(type).label}</h2>
      <table>
        <thead><tr><th>Date and time</th><th>Reading</th><th>${beside}</th><th>Note</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  });
  const body = `
    <h1>Readings measured at home</h1>
    <div class="subtitle">${escapeHtml(name)} · ${readings.length} ${readings.length === 1 ? "reading" : "readings"} · ${escapeHtml(period)}</div>
    <div class="comment-box" style="border: 1px solid #d97706; background: #fef3c7;">
      <strong>Self-reported home record, not a clinical document.</strong>
      ${escapeHtml(name)} measured these at home and wrote them down in RxVitals, a part of RxPharmily.
      RxPharmily does not check or interpret the numbers and gives no medical advice about them.
      What they mean is for a health professional to say.
    </div>
    ${tables.join("")}`;
  return wrapPdfDocument(body, "RxVitals");
}
