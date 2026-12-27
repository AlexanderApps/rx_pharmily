const plural = (word: string) =>
  /(s|x|ch|sh)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;

/** The unit in a sentence: "boxes", "boxes of 14", or "units" when nobody said. */
export function unitWord(quantity: number, unit: string | null | undefined): string {
  const [first = "", ...rest] = (unit?.trim() || "unit").split(" ");
  // A unit such as "mL" or "10 strips" is left as it was typed.
  if (!/^[A-Z]?[a-z]+$/.test(first)) return [first, ...rest].join(" ");
  const word = first.toLowerCase();
  return [quantity === 1 || /(ss|es|[^s]s)$/.test(word) ? word : plural(word), ...rest].join(" ");
}

/** "40 boxes" */
export const amountText = (quantity: number, unit: string | null | undefined) =>
  `${quantity.toLocaleString("en")} ${unitWord(quantity, unit)}`;

/** The same where the unit may not be known any more. Then it is only the number. */
export const askedText = (quantity: number, unit: string | null) =>
  unit ? amountText(quantity, unit) : quantity.toLocaleString("en");
