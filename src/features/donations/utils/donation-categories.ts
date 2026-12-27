/** What a donation can be: broader than the drug-class categories used for products. */
export const DONATION_CATEGORIES = [
  "Medical Supplies",
  "Medications",
  "Equipment",
  "Consumables",
  "Furniture",
  "Electronics",
  "Linens & Textiles",
  "Diagnostic Tools",
] as const;

/**
 * Donations store category names. Older rows stored the option's number
 * instead ("2" = the second option, Medications), so those are translated
 * when a row is read; editing and saving one stores the name. Append new
 * options at the end of the list so the old numbers keep their meaning.
 */
export function toCategoryNames(stored: string[] | null | undefined): string[] {
  const names = (stored ?? []).map((value) =>
    /^\d+$/.test(value) ? (DONATION_CATEGORIES[Number(value) - 1] ?? value) : value,
  );
  return [...new Set(names)];
}

/** Both ways a category can be stored, for a filter. */
export const storedAs = (names: string[]): string[] =>
  names.flatMap((name) => {
    const at = (DONATION_CATEGORIES as readonly string[]).indexOf(name);
    return at < 0 ? [name] : [name, String(at + 1)];
  });
