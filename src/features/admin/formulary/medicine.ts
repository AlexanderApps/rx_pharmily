import { parseForm, parsePack, parseStrength } from "@/features/rxrfqs/utils/suggest-price-lines";
import type { Option } from "@/shared/ui/options";

/** A medicine the way an admin fills it in. What isn't known is empty. */
export interface MedicineDraft {
  name: string;
  ingredient: string;
  strength: string;
  form: string;
  group: string;
  unit: string;
  /** How many are in a pack, as it was typed. */
  pack: string;
  atc: string;
}

export const NO_MEDICINE: MedicineDraft = { name: "", ingredient: "", strength: "", form: "", group: "", unit: "", pack: "", atc: "" };

export interface MedicineRow {
  name: string;
  generic_name: string | null;
  strength: string | null;
  dosage_form: string | null;
  category: string | null;
  default_unit: string | null;
  pack_size: number | null;
  atc_code: string | null;
}

export const toDraft = (row: MedicineRow): MedicineDraft => ({
  name: row.name,
  ingredient: row.generic_name ?? "",
  strength: row.strength ?? "",
  form: row.dosage_form ?? "",
  group: row.category ?? "",
  unit: row.default_unit ?? "",
  pack: row.pack_size ? String(row.pack_size) : "",
  atc: row.atc_code ?? "",
});

const orNull = (text: string) => text.trim() || null;

export const toRow = (draft: MedicineDraft): MedicineRow => ({
  name: draft.name.trim(),
  generic_name: orNull(draft.ingredient),
  strength: orNull(draft.strength),
  dosage_form: orNull(draft.form),
  category: orNull(draft.group),
  default_unit: orNull(draft.unit),
  pack_size: draft.pack.trim() ? Number(draft.pack) : null,
  atc_code: orNull(draft.atc)?.toUpperCase() ?? null,
});

const MOST_IN_PACK = 10_000;

export function medicineErrors({ name, pack }: MedicineDraft): Partial<Record<keyof MedicineDraft, string>> {
  const count = Number(pack);
  return {
    ...(name.trim() ? {} : { name: "Write the name and the strength." }),
    ...(pack.trim() && !(Number.isInteger(count) && count > 0 && count <= MOST_IN_PACK) ? { pack: "Type a whole number." } : {}),
  };
}

const FORMS = ["Tablet", "Capsule", "Syrup", "Suspension", "Solution", "Injection", "Cream", "Ointment", "Drops", "Inhaler", "Powder", "Suppository"];

const isSame = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** One that was saved in another way still shows, and the first row takes the choice back. */
export function choicesOf(names: string[], value: string): { options: Option[]; value: string | null } {
  const known = names.find((name) => isSame(name, value));
  const all = value && !known ? [value, ...names] : names;
  return {
    options: [...(value ? [{ value: "", label: "None" }] : []), ...all.map((name) => ({ value: name, label: name }))],
    value: (known ?? value) || null,
  };
}

export const formChoices = (value: string) => choicesOf(FORMS, value);

/** Fills in what the name says already: "Azithromycin 250 mg tablets, pack of 6". An admin reads it before it counts. */
export function draftFromName(name: string, group: string | null, unit: string | null): MedicineDraft {
  const form = parseForm(name);
  const [before] = name.split(/\s\d/);
  return {
    ...NO_MEDICINE,
    name: name.trim(),
    ingredient: before.length < name.length ? before.trim() : "",
    strength: parseStrength(name)?.replace(/(\d)([a-z%])/gi, "$1 $2") ?? "",
    form: FORMS.find((known) => isSame(known, form ?? "")) ?? "",
    group: group ?? "",
    unit: unit ?? "",
    pack: String(parsePack(name) ?? ""),
  };
}
