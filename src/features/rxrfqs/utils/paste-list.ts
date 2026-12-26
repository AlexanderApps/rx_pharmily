import type { Medicine } from "@/features/catalog/api";

/** One line of a pasted list, before its medicine is looked up. */
export interface PastedLine {
  text: string;
  name: string;
  quantity: number | null;
  unit: string;
}

export const MOST_LINES = 100;

const UNIT = "(?:boxe?s?|packe?t?s?|packs?|bottles?|vials?|amp(?:oule)?s?|tab(?:let)?s?|cap(?:sule)?s?|sachets?|tubes?|cartons?|strips?|pieces?|pcs?|units?|kits?|rolls?|pairs?|tins?|syringes?)";
const STRENGTH = /\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%)/i;
const NUMBER = /^\d{1,3}(?:,\d{3})+$|^\d+$/;

const HEADING = /^(?:item|items|medicines?|products?|drugs?|names?|descriptions?|qty|quantity|units?|uom|total)$/i;

const toNumber = (text: string): number | null => {
  const plain = text.trim();
  return NUMBER.test(plain) ? Number(plain.replace(/,/g, "")) || null : null;
};
const toUnit = (text: string) => {
  const plain = text.trim().replace(/\s+/g, " ");
  return plain ? plain[0].toUpperCase() + plain.slice(1) : "";
};

/**
 * Reads what people paste from a spreadsheet, a chat or an email. A number only counts as the
 * quantity when that is plain, because in "Paracetamol 500" it is the strength.
 */
export function readLine(raw: string): PastedLine | null {
  const text = raw.trim();
  if (!/[a-z]{3}/i.test(text)) return null;
  const line = (name: string, quantity: number | null = null, unit = ""): PastedLine => ({
    text: text.replace(/\t+/g, "  "),
    name: name.trim().replace(/[\s,;:–-]+$/, ""),
    quantity,
    unit: toUnit(unit),
  });

  // Cells from a spreadsheet: the first one with words is the name, the next number the quantity.
  if (text.includes("\t")) {
    const cells = text.split("\t").map((cell) => cell.trim());
    const nameAt = cells.findIndex((cell) => /[a-z]{3}/i.test(cell));
    const rest = cells.slice(nameAt + 1);
    const numberAt = rest.findIndex((cell) => toNumber(cell) !== null);
    if (numberAt < 0) {
      const together = rest.map((cell) => cell.match(/^(\d[\d,]*)\s*([a-z].*)$/i)).find(Boolean);
      return together ? line(cells[nameAt], toNumber(together[1]), together[2]) : line(cells[nameAt]);
    }
    const unit = rest.find((cell, index) => index !== numberAt && new RegExp(`^${UNIT}\\b`, "i").test(cell));
    return line(cells[nameAt], toNumber(rest[numberAt]), unit);
  }

  // "1. ", "2) " and bullets in front.
  const plain = text.replace(/^(?:\d{1,3}[.)]\s+|[-•*]\s*)/, "");

  // "120 x Amoxicillin 500 mg", "20 boxes of Amoxicillin 500 mg"
  const front = plain.match(new RegExp(`^(\\d[\\d,]*)\\s*(?:[x×]\\s+|(${UNIT}\\b(?:\\s+of\\s+\\d+\\b)?)\\s+(?:of\\s+|x\\s+)?)(.+)$`, "i"));
  if (front) return line(front[3], toNumber(front[1]), front[2]);

  // "Amoxicillin 500 mg caps 120 box of 100", "Amoxicillin 500 mg caps - 120 boxes"
  const withUnit = plain.match(new RegExp(`^(.+?)[\\s,;:–-]+[x×]?\\s*(\\d[\\d,]*)\\s*(${UNIT}\\b(?:\\s+of\\s+\\d+)?)\\.?$`, "i"));
  if (withUnit) return line(withUnit[1], toNumber(withUnit[2]), withUnit[3]);

  // "Amoxicillin 500 mg caps x 120", ", 120", "- 120", or a last number after a strength.
  const last = plain.match(/^(.+?)(\s*[,;:–-]\s*|\s+[x×]\s*|\s+)(\d[\d,]*)$/);
  if (last && (last[2].trim() || STRENGTH.test(last[1]))) return line(last[1], toNumber(last[3]));
  return line(plain);
}

export const readList = (text: string): PastedLine[] =>
  text
    .split(/\r?\n/)
    .flatMap((row) => readLine(row) ?? [])
    .filter((line) => !HEADING.test(line.name))
    .slice(0, MOST_LINES);

const FORMS: [RegExp, string][] = [
  [/^(tabs?|tablets?|caplets?)$/, "tablet"],
  [/^(caps?|capsules?)$/, "capsule"],
  [/^(syr|syrup|susp|suspension)$/, "syrup"],
  [/^(inj|injection|vials?|amps?|ampoules?)$/, "injection"],
  [/^(oint|ointment)$/, "ointment"],
  [/^(supps?|suppository|suppositories)$/, "suppository"],
];
const SMALL_WORDS = new Set(["of", "and", "with", "for", "the", "x"]);

/** "Amoxicillin 500 mg caps" becomes amoxicillin, 500mg, capsule. */
export function wordsOf(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/µg/g, "mcg")
    .replace(/(\d)\s+(mg|mcg|g|ml|iu|%)(?![a-z])/g, "$1$2")
    .split(/[^a-z0-9.%]+/)
    .filter((word) => word && !SMALL_WORDS.has(word))
    .map((word) => FORMS.find(([form]) => form.test(word))?.[1] ?? word);
}

const hasNumber = (word: string) => /\d/.test(word);

/** The word to look the medicine up by. */
export const mainWord = (name: string) => wordsOf(name).find((word) => /^[a-z]{3,}$/.test(word)) ?? "";

/**
 * The one medicine this can only be, or null. Every word has to fit, and the numbers have to
 * be the same on both sides: the wrong strength is worse than asking.
 */
export function matchMedicine(name: string, found: Medicine[]): Medicine | null {
  const wanted = wordsOf(name);
  if (!wanted.length) return null;
  const numbers = (words: string[]) => words.filter(hasNumber).sort().join(" ");
  const fits = found.filter((medicine) => {
    const words = wordsOf(medicine.label);
    if (numbers(words) !== numbers(wanted)) return false;
    return wanted.every((word) => hasNumber(word) || words.some((other) => other === word || (word.length > 4 && other.startsWith(word))));
  });
  if (fits.length === 1) return fits[0];
  const same = fits.filter((medicine) => wordsOf(medicine.label).sort().join(" ") === [...wanted].sort().join(" "));
  return same.length === 1 ? same[0] : null;
}
