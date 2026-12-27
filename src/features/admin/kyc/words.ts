import type { UserProfession } from "@/features/profile/types/profile.types";
import { documentName, type KycPhoto } from "@/features/verification/api";
import type { Owner } from "@/lib/private-files";

/** What an admin goes through before a yes. */
export const CHECKS: Record<Owner["type"], string[]> = {
  user: ["Name matches the profile", "Licence is still valid", "Photo of the ID is readable", "Number checked on the register"],
  facility: ["Name and address match the permit", "Permit is still valid", "Photos are readable", "Number checked on the register"],
  organization: ["Name matches the registration", "Photos are readable", "Number checked on the register"],
};

/** What someone said they are, as the profession an admin confirms. */
export function guessProfession(role: string | null, profession: string | null): UserProfession | null {
  if (profession) return profession as UserProfession;
  if (role === "Pharmacist") return "Pharmacist";
  return role === "Pharmacy Technician" ? "Technician" : null;
}

/** "Government ID 1" and "Government ID 2" when there are two of them. */
export function documentTabs(documents: Pick<KycPhoto, "id" | "type">[]): { value: string; label: string }[] {
  return documents.map(({ id, type }, index) => {
    const same = documents.filter((one) => one.type === type);
    const which = documents.slice(0, index + 1).filter((one) => one.type === type).length;
    return { value: id, label: same.length > 1 ? `${documentName(type)} ${which}` : documentName(type) };
  });
}
