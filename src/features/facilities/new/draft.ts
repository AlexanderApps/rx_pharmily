import { checkPhoneNumber } from "@/shared/utils/phone-number";
import type { PlaceKind } from "../place";

export interface PlaceDraft {
  kind: PlaceKind;
  name: string;
  /** Of a facility, by the names the admins keep. */
  types: string[];
  /** Of an organization. */
  type: string;
  registrationNumber: string;
  region: string;
  location: string;
  address: string;
  phone: string;
  email: string;
}

export const newPlace = (kind: PlaceKind): PlaceDraft => ({
  kind,
  name: "",
  types: [],
  type: "",
  registrationNumber: "",
  region: "",
  location: "",
  address: "",
  phone: "",
  email: "",
});

export type PlaceErrors = Partial<Record<keyof PlaceDraft, string>>;

export function placeErrors(draft: PlaceDraft): PlaceErrors {
  const errors: PlaceErrors = {};
  const isFacility = draft.kind === "facility";
  if (!draft.name.trim()) errors.name = "Type its name.";
  if (isFacility && !draft.types.length) errors.types = "Choose what it is.";
  if (!isFacility && !draft.type) errors.type = "Choose what it is.";
  if (!draft.region) errors.region = "Choose a region.";
  if (isFacility && !draft.location.trim()) errors.location = "Type its Ghana Post GPS address.";
  if (isFacility && !draft.address.trim()) errors.address = "Type its address.";
  if (draft.phone.trim()) {
    const { error } = checkPhoneNumber(draft.phone);
    if (error) errors.phone = error;
  }
  if (draft.email.trim() && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) errors.email = "Check the email address.";
  return errors;
}

export function placeChecks(draft: PlaceDraft) {
  const errors = placeErrors(draft);
  const isFacility = draft.kind === "facility";
  const state = (...fields: (keyof PlaceDraft)[]) => (fields.some((field) => errors[field]) ? "missing" : "done") as "missing" | "done";
  return [
    { label: "Name and type", state: state("name", "types", "type") },
    { label: isFacility ? "Region and address" : "Region", state: state("region", "location", "address") },
    {
      label: "Phone or email",
      state: draft.phone.trim() || draft.email.trim() ? state("phone", "email") : ("missing" as const),
    },
  ];
}

/** The request for an admin. An organization has no address of its own. */
export function toCreationRow(draft: PlaceDraft, id: string, userId: string) {
  const text = (value: string) => value.trim() || null;
  const shared = {
    id,
    requested_by: userId,
    name: draft.name.trim(),
    registration_number: text(draft.registrationNumber),
    region: draft.region,
    phone: draft.phone.trim() ? (checkPhoneNumber(draft.phone).e164 ?? null) : null,
    email: text(draft.email),
  };
  return draft.kind === "facility"
    ? { ...shared, type: draft.types, location: draft.location.trim(), address: text(draft.address) }
    : { ...shared, type: draft.type, headquarters_location: text(draft.location) };
}
