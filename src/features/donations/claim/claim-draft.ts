import { newId } from "@/shared/utils/new-id";
import type { Item } from "../api";

/** A claim as it is sent. */
export interface ClaimDraft {
  id: string;
  facilityId: string;
  note: string;
  items: { id: string; itemId: string; product: string; quantity: number }[];
}

/** The same while it is filled in. */
export interface ClaimForm {
  id: string;
  facilityId: string | null;
  note: string;
  /** How many of each, for the ones that are ticked. */
  picked: Record<string, { id: string; quantity: number }>;
}

/** Starts with the one that was opened. How many is for them to say. */
export const newClaim = (facilities: { id: string }[], itemId?: string, id = newId()): ClaimForm => ({
  id,
  facilityId: facilities.length === 1 ? facilities[0].id : null,
  note: "",
  picked: itemId ? { [itemId]: { id: newId(), quantity: 0 } } : {},
});

export function togglePick(form: ClaimForm, itemId: string): ClaimForm {
  const { [itemId]: before, ...others } = form.picked;
  return { ...form, picked: before ? others : { ...form.picked, [itemId]: { id: newId(), quantity: 0 } } };
}

export interface ClaimErrors {
  facility?: string;
  /** Nothing ticked at all. */
  items?: string;
  /** By item. */
  quantity: Record<string, string>;
}

export function whatIsMissing(form: ClaimForm, left: Item[]): ClaimErrors {
  const errors: ClaimErrors = { quantity: {} };
  if (!form.facilityId) errors.facility = "Choose who needs it.";
  if (!left.some((item) => form.picked[item.id])) errors.items = "Tick what you need.";
  for (const item of left) if (form.picked[item.id]?.quantity === 0) errors.quantity[item.id] = "Say how many you need.";
  return errors;
}

/** Ready to send, or null while something is missing. */
export function toSend(form: ClaimForm, left: Item[]): ClaimDraft | null {
  const { facility, items, quantity } = whatIsMissing(form, left);
  if (facility || items || Object.keys(quantity).length || !form.facilityId) return null;
  return {
    id: form.id,
    facilityId: form.facilityId,
    note: form.note,
    items: left.flatMap(({ id, product }) => {
      const pick = form.picked[id];
      return pick ? [{ id: pick.id, itemId: id, product, quantity: pick.quantity }] : [];
    }),
  };
}
