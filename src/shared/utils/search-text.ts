/**
 * What someone typed, ready for a database search. The signs that mean something there are
 * taken out, so "50%" or "a,b" searches for the words and can't break the request.
 */
export function searchPattern(text: string): string | null {
  const words = text.replace(/[%_*"\\(),]/g, " ").replace(/\s+/g, " ").trim();
  return words ? `%${words}%` : null;
}
