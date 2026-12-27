/** Whole packs only. */
export const toQuantity = (text: string): number | null => Number(text.replace(/\D/g, "").slice(0, 7)) || null;
