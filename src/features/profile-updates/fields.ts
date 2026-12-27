import { PROFESSION_OPTIONS, ROLE_OPTIONS, TITLE_OPTIONS } from "@/features/profile/words";
import { checkPhoneNumber } from "@/shared/utils/phone-number";
import type { Option } from "@/shared/ui/options";
import type { ProfileUpdateEntityType } from "./types/profile-update.types";

/** What an admin checked, and has to look at again before it changes. The names are the ones the admins' screens know. */
export interface CheckedField {
  key: string;
  label: string;
  kind: "text" | "phone" | "email" | "choice" | "region" | "facilityTypes";
  options?: Option[];
  /** The database can't do without it. */
  isRequired?: boolean;
}

export const ORGANIZATION_TYPES: Option[] = [
  { value: "Pharmacy Chain", label: "Pharmacy chain" },
  { value: "Healthcare Group", label: "Healthcare group" },
  { value: "Distributor Network", label: "Distributor network" },
  { value: "Other", label: "Other" },
];

const PLACE: CheckedField[] = [
  { key: "address", label: "Address", kind: "text" },
  { key: "phone", label: "Phone", kind: "phone" },
  { key: "email", label: "Email", kind: "email" },
];

export const CHECKED_FIELDS: Record<ProfileUpdateEntityType, CheckedField[]> = {
  user: [
    { key: "fullName", label: "Full name", kind: "text", isRequired: true },
    { key: "title", label: "Title", kind: "choice", options: TITLE_OPTIONS },
    { key: "profession", label: "Profession", kind: "choice", options: PROFESSION_OPTIONS },
    { key: "licenseNumber", label: "Licence number", kind: "text" },
    { key: "role", label: "Role", kind: "choice", options: ROLE_OPTIONS },
    { key: "phone", label: "Phone", kind: "phone" },
  ],
  facility: [
    { key: "name", label: "Name", kind: "text", isRequired: true },
    { key: "type", label: "Type", kind: "facilityTypes", isRequired: true },
    { key: "registrationNumber", label: "Registration number", kind: "text" },
    { key: "region", label: "Region", kind: "region", isRequired: true },
    { key: "location", label: "Ghana Post GPS", kind: "text", isRequired: true },
    ...PLACE,
  ],
  organization: [
    { key: "name", label: "Name", kind: "text", isRequired: true },
    {
      key: "type",
      label: "Type",
      kind: "choice",
      options: ORGANIZATION_TYPES,
      isRequired: true,
    },
    { key: "region", label: "Region", kind: "region" },
    { key: "location", label: "Headquarters, Ghana Post GPS", kind: "text" },
    ...PLACE,
  ],
};

export type Values = Record<string, string>;

/** The ones that are different now. */
export function changesOf(now: Values, wanted: Values): Values {
  return Object.fromEntries(
    Object.entries(wanted)
      .map(([key, value]) => [key, value.trim()])
      .filter(([key, value]) => value !== (now[key] ?? "")),
  );
}

/** A phone number is proved with a code afterwards. Everything else needs a document that shows it. */
export const needsDocument = (changes: Values): boolean => Object.keys(changes).some((key) => key !== "phone");

/** What is still wrong, by field. "document" and "all" are not fields. Without a number of documents, none is needed. */
export function problemsOf(fields: CheckedField[], changes: Values, documents?: number): Values {
  const problems: Values = {};
  if (!Object.keys(changes).length) return { all: "Change something first." };
  for (const { key, label, kind, isRequired } of fields) {
    const value = changes[key];
    if (value === undefined) continue;
    if (isRequired && !value) problems[key] = `${label} can't be empty.`;
    if (kind === "phone" && value) {
      const { error } = checkPhoneNumber(value);
      if (error) problems[key] = error;
    }
    if (kind === "email" && value && !/^\S+@\S+\.\S+$/.test(value)) problems[key] = "Check the email address.";
  }
  if (documents === 0 && needsDocument(changes)) problems.document = "Add a photo of something that shows it.";
  return problems;
}

/** Several types are kept in one text, as the admins' screens expect. */
export const SEPARATOR = ", ";

const COLUMNS: Record<string, string> = {
  name: "name",
  type: "type",
  registrationNumber: "registration_number",
  location: "location",
  region: "region",
  address: "address",
  phone: "phone",
  email: "email",
};

/** For a facility or organization that no admin has checked yet, so its owner changes it directly. */
export function toPlaceRow(kind: "facility" | "organization", changes: Values): Record<string, string | string[] | null> {
  return Object.fromEntries(
    Object.entries(changes).map(([key, value]) => {
      if (key === "type" && kind === "facility") return ["type", value.split(SEPARATOR)];
      if (key === "location" && kind === "organization") return ["headquarters_location", value || null];
      return [COLUMNS[key], (key === "phone" ? checkPhoneNumber(value).e164 : value) || null];
    }),
  );
}
