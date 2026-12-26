// Suggests which of a facility's own price lines answers an RFQ line.
// Suggestions only: nothing links a facility item to a product, and a
// person always picks. Ranked by, in order: a remembered choice, same ATC
// code + strength + form, same generic + strength (+ form), then name
// similarity. A different strength of the same generic is offered only as
// an alternative, and only when the RFQ line allows alternatives.

import type { Product } from "@/features/catalog/types/catalog.types";
import type { PriceTemplateItem } from "@/features/profile/types/profile.types";

export interface PriceSuggestion {
  line: PriceTemplateItem;
  templateTitle: string;
  confidence: number; // 0–100
  remembered: boolean;
  alternative: boolean;
  // Rate in the RFQ's unit, when the line is priced per pack and the RFQ
  // asks for single units (box of 28 at 140 → 5.00 per tablet).
  unitsPerPack?: number;
  ratePerRfqUnit: number;
  unitNote?: string; // e.g. "Box of 28 → per tablet", or "check the unit"
}

const FORMS: [RegExp, string][] = [
  [/\b(tab|tabs|tablets?|caplets?)\b/i, "tablet"],
  [/\b(cap|caps|capsules?)\b/i, "capsule"],
  [/\b(syr|syrup|susp|suspension|elixir)\b/i, "syrup"],
  [/\b(inj|injection|vial|ampoule|amp)\b/i, "injection"],
  [/\b(cream|crm)\b/i, "cream"],
  [/\b(oint|ointment)\b/i, "ointment"],
  [/\b(drops?)\b/i, "drops"],
  [/\b(inhaler|puff)\b/i, "inhaler"],
  [/\b(supp|suppository|suppositories)\b/i, "suppository"],
];
const STRENGTH = /(\d+(?:\.\d+)?)\s*(mg|mcg|µg|g|ml|iu|%)(?:\s*\/\s*(\d*(?:\.\d+)?)\s*(ml|g))?/i;
// Pack size in a name, most explicit form first: "x28", "28's", "pack of 28",
// then "28 tabs" (last: "Amlo 10 TABS 28's" means 28, not 10).
const PACKS = [
  /\bx\s*(\d{1,4})\b/i,
  /\b(\d{1,4})\s*'s\b/i,
  /\bpack\s+of\s+(\d{1,4})\b/i,
  /\b(\d{1,4})\s*(?:tabs|tablets|caps|capsules)\b/i,
];
const PACK_UNITS = /^(box|pack|packet|strip|carton|blister|bottle of|tin)/i;
const SINGLE_UNITS = /^(tab|tablet|cap|capsule|each|nos|no|unit|piece|pc)/i;

const norm = (s?: string) => (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();

export function parseStrength(text?: string): string | undefined {
  const m = STRENGTH.exec(text ?? "");
  if (!m) return undefined;
  const base = `${m[1]}${m[2].toLowerCase().replace("µg", "mcg")}`;
  return m[4] ? `${base}/${m[3] || "1"}${m[4].toLowerCase()}` : base;
}

export function parseForm(text?: string): string | undefined {
  return FORMS.find(([re]) => re.test(text ?? ""))?.[1];
}

export function parsePack(text?: string): number | undefined {
  const t = (text ?? "").replace(STRENGTH, " ");
  for (const re of PACKS) {
    const n = Number(re.exec(t)?.[1]);
    if (n > 1) return n;
  }
  return undefined;
}

function words(text?: string): Set<string> {
  return new Set(
    norm(text)
      .replace(STRENGTH, " ")
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2 && !FORMS.some(([re]) => re.test(w))),
  );
}

function nameSimilarity(a?: string, b?: string): number {
  const wa = words(a);
  const wb = words(b);
  if (!wa.size || !wb.size) return 0;
  let common = 0;
  wa.forEach((w) => {
    if (wb.has(w) || [...wb].some((x) => x.slice(0, 5) === w.slice(0, 5) && w.length > 4)) common++;
  });
  return common / Math.max(wa.size, wb.size);
}

const sameAtc = (a?: string, b?: string) => {
  const x = norm(a).split("/")[0].replace(/\s/g, "");
  const y = norm(b).split("/")[0].replace(/\s/g, "");
  return !!x && x.length >= 5 && x === y;
};

export function itemKey(line: PriceTemplateItem): string {
  return line.itemCode || norm(line.product);
}

/** 14 in "Box of 14". */
const packOf = (unit: string): number | undefined => Number(/\bof\s+(\d{1,4})\b/i.exec(unit)?.[1]) || undefined;
const baseUnit = (unit: string) => unit.replace(/\s+of\s+\d+.*$/i, "").replace(/(?<=x|s)es$|s$/, "");

/** Unit conversion from the line's unit to the RFQ's unit. */
export function convert(line: PriceTemplateItem, rfqUom: string): Pick<PriceSuggestion, "unitsPerPack" | "ratePerRfqUnit" | "unitNote"> {
  const unit = norm(line.unit);
  const want = norm(rfqUom);
  const pack = line.packSize ?? parsePack(line.product) ?? packOf(unit);
  // "Box of 14" is the line's own box when that holds 14 too.
  const wantPack = packOf(want);
  if (wantPack && unit && baseUnit(unit) === baseUnit(want)) {
    if (pack === wantPack) return { ratePerRfqUnit: line.rate };
    return { ratePerRfqUnit: line.rate, unitNote: pack ? `${line.unit} of ${pack}: check the unit` : `Is it a ${want}?` };
  }
  if (!unit || unit === want || (SINGLE_UNITS.test(unit) && SINGLE_UNITS.test(want))) {
    return { ratePerRfqUnit: line.rate };
  }
  if (pack && PACK_UNITS.test(unit) && SINGLE_UNITS.test(want)) {
    return {
      unitsPerPack: pack,
      ratePerRfqUnit: Math.round((line.rate / pack) * 100) / 100,
      unitNote: `${line.unit} of ${pack} → per ${rfqUom.toLowerCase()}`,
    };
  }
  return { ratePerRfqUnit: line.rate, unitNote: `Priced per ${line.unit}: check the unit` };
}

export function suggestPriceLines(opts: {
  product?: Product;
  rfqUom: string;
  allowAlternatives: boolean;
  templates: { title: string; items: PriceTemplateItem[] }[];
  remembered?: Set<string>; // item keys chosen before for this product
  limit?: number;
}): PriceSuggestion[] {
  const { product, rfqUom, allowAlternatives, templates, remembered, limit = 3 } = opts;
  if (!product) return [];
  const pStrength = product.strength ?? parseStrength(product.name);
  const pForm = norm(product.dosageForm) || parseForm(product.name);
  const pGeneric = norm(product.genericName);

  const out: PriceSuggestion[] = [];
  for (const t of templates) {
    for (const line of t.items) {
      const lStrength = parseStrength(line.product);
      const lForm = parseForm(line.product);
      const lGeneric = norm(line.genericName);
      const strengthOk = !!pStrength && pStrength === lStrength;
      const strengthClash = !!pStrength && !!lStrength && pStrength !== lStrength;
      const formOk = !pForm || !lForm || pForm === lForm;
      const genericOk =
        (!!pGeneric && (pGeneric === lGeneric || norm(line.product).includes(pGeneric))) ||
        sameAtc(product.atcCode, line.atcCode);
      const isRemembered = !!remembered?.has(itemKey(line));

      let confidence = 0;
      let alternative = false;
      const atcOk = sameAtc(product.atcCode, line.atcCode);
      if (genericOk && (strengthClash || !formOk)) {
        // same medicine, different strength or form: only as an alternative
        alternative = true;
        confidence = 40;
      } else if (atcOk && strengthOk) {
        confidence = 95;
      } else if (genericOk && strengthOk) {
        confidence = lForm && pForm ? 90 : 80;
      } else if (atcOk && !lStrength) {
        confidence = 85; // same molecule; strength not in the name
      } else if (genericOk && !lStrength) {
        confidence = 60;
      } else if (formOk && !strengthClash) {
        const sim = nameSimilarity(product.genericName || product.name, line.product);
        confidence = Math.round(sim * (strengthOk ? 75 : 50));
      }
      if (isRemembered && !alternative) confidence = Math.max(confidence, 99);
      if (confidence < 25 || (alternative && !allowAlternatives)) continue;

      out.push({
        line,
        templateTitle: t.title,
        confidence,
        remembered: isRemembered,
        alternative,
        ...convert(line, rfqUom),
      });
    }
  }
  return out
    .sort((a, b) => Number(b.remembered) - Number(a.remembered) || b.confidence - a.confidence)
    .slice(0, limit);
}
