/**
 * What someone typed, ready for a database search. The signs that mean something there are
 * taken out, so "50%" or "a,b" searches for the words and can't break the request.
 */
export function searchPattern(text: string): string | null {
  const words = text.replace(/[%_*"\\(),]/g, " ").replace(/\s+/g, " ").trim();
  return words ? `%${words}%` : null;
}

/** For telling whether two names are the same: "500MG Caps" and "500 mg caps" are. */
export const plainName = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .trim();
