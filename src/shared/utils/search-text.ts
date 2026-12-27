/**
 * What someone typed, ready for a database search. The signs that mean something there are
 * taken out, so "50%" or "a,b" searches for the words and can't break the request.
 */
export function searchPattern(text: string): string | null {
  const words = text.replace(/[%_*"\\(),]/g, " ").replace(/\s+/g, " ").trim();
  return words ? `%${words}%` : null;
}

const LONGEST_TITLE = 60;

/** A title out of what someone wrote: the first sentence, or as much of it as fits on a line. */
export function titleOf(text: string | null, otherwise: string): string {
  const [line = ""] = (text ?? "").trim().split("\n");
  // A dot inside "2.5 mg" isn't the end of a sentence.
  const sentence = line.split(/(?<=[?])\s|[.!]\s/)[0].replace(/[.!]$/, "").trim();
  if (!sentence) return otherwise;
  if (sentence.length <= LONGEST_TITLE) return sentence;
  return `${sentence.slice(0, LONGEST_TITLE).replace(/\s+\S*$/, "")}…`;
}

/** For telling whether two names are the same: "500MG Caps" and "500 mg caps" are. */
export const plainName = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .trim();
