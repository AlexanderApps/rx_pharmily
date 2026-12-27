import { parseAmount } from "@/shared/utils/format";
import { newId } from "@/shared/utils/new-id";
import type { Answer } from "../api";
import type { MediscopeAvailability } from "../types/mediscope.types";

/** An answer as it is sent. */
export interface AnswerDraft {
  id: string;
  facilityId: string;
  /** Where people can get it. */
  place: string;
  availability: MediscopeAvailability;
  price: number;
  currency: string;
  note: string;
}

/** The same while it is typed. */
export interface AnswerText {
  id: string;
  facilityId: string | null;
  availability: MediscopeAvailability | null;
  price: string;
  currency: string;
  note: string;
}

export const newAnswer = (facilities: { id: string }[]): AnswerText => ({
  id: newId(),
  facilityId: facilities.length === 1 ? facilities[0].id : null,
  availability: null,
  price: "",
  currency: "GHS",
  note: "",
});

export const answerTextOf = (answer: Answer): AnswerText => ({
  id: answer.id,
  facilityId: answer.facilityId,
  availability: answer.availability,
  price: answer.price.toFixed(2),
  currency: answer.currency,
  note: answer.note,
});

export type AnswerErrors = Partial<Record<"availability" | "facility" | "price" | "note", string>>;

export function whatIsMissing(answer: AnswerText): AnswerErrors {
  const missing: AnswerErrors = {};
  if (!answer.availability) missing.availability = "Choose one.";
  if (!answer.facilityId) missing.facility = "Choose where it is.";
  if (!parseAmount(answer.price)) missing.price = "Give a price, such as 92.00.";
  if (answer.availability === "partial" && !answer.note.trim()) missing.note = "Say how much you have.";
  return missing;
}

/** Ready to send, or null while something is missing. */
export function toSend(answer: AnswerText, facilities: { id: string; name: string }[]): AnswerDraft | null {
  const { availability, facilityId } = answer;
  const price = parseAmount(answer.price);
  if (Object.keys(whatIsMissing(answer)).length || !availability || !facilityId || !price) return null;
  const place = facilities.find((facility) => facility.id === facilityId)?.name ?? "";
  return { ...answer, availability, facilityId, place, price };
}
