import type { UserProfession, UserRole } from "./types/profile.types";

const PROFESSIONS: Record<UserProfession, string> = {
  Pharmacist: "Pharmacist",
  Technician: "Pharmacy technician",
  MCA: "Medicine counter assistant",
  Other: "Other",
};

const ROLES: Record<UserRole, string> = {
  Pharmacist: "Pharmacist",
  "Pharmacy Technician": "Pharmacy technician",
  "Facility Admin": "Facility admin",
  "Procurement Officer": "Procurement officer",
  Other: "Other",
};

const optionsOf = (names: Record<string, string>) => Object.entries(names).map(([value, label]) => ({ value, label }));

export const PROFESSION_OPTIONS = optionsOf(PROFESSIONS);
export const ROLE_OPTIONS = optionsOf(ROLES);
export const TITLE_OPTIONS = ["Mr.", "Mrs.", "Ms.", "Dr. (PharmD)", "Dr. (PhD)", "Dr. (MD)", "Prof.", "Other"].map(
  (value) => ({ value, label: value }),
);
export const GENDER_OPTIONS = ["Female", "Male", "Other", "Prefer not to say"].map((value) => ({ value, label: value }));

export const professionName = (profession: string | null): string =>
  profession ? (PROFESSIONS[profession as UserProfession] ?? profession) : "";
export const roleName = (role: string): string => ROLES[role as UserRole] ?? role;

/** "Verified pharmacist". "Other" says nothing about them. */
export const verifiedName = (profession: string | null): string =>
  profession && profession !== "Other" ? `Verified ${professionName(profession).toLowerCase()}` : "Verified";
