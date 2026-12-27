import { toReading, toRow, type VitalRow } from "./api";
import { nearest, roundTicks, spread } from "./chart-scale";
import { emptyDraft, readDraft, toDraft, type Draft } from "./draft";
import { besideText, fullText, inUnit, pulseOf, shortText, type Reading } from "./kinds";
import { vitalsHtml } from "./vitals-pdf";

const NOW = new Date("2026-12-27T07:10:30");

const pressure: Reading = {
  id: "a",
  type: "blood_pressure",
  at: new Date("2026-12-27T07:10:00").toISOString(),
  values: [122, 80],
  unit: "mmHg",
  pulse: 72,
  context: null,
  note: "Before breakfast",
};

const typed = (values: Partial<Draft>): Draft => ({ ...emptyDraft(values.type ?? "blood_pressure", {}, NOW), ...values });
const errorsOf = (values: Partial<Draft>) => {
  const result = readDraft(typed(values), NOW);
  return "errors" in result ? result.errors : null;
};

it("writes readings as people say them", () => {
  expect([shortText(pressure), fullText(pressure), besideText(pressure)]).toEqual(["122/80", "122/80 mmHg", "72 a minute"]);
  const glucose: Reading = { ...pressure, type: "blood_glucose", values: [5.4], unit: "mmol/L", pulse: null, context: "fasting" };
  expect([shortText(glucose), besideText(glucose)]).toEqual(["5.4 mmol/L", "Fasting"]);
  expect(shortText({ type: "oxygen_saturation", values: [98], unit: "%" })).toBe("98%");
  expect(shortText({ type: "temperature", values: [36.6], unit: "°C" })).toBe("36.6°C");
  const pulse = pulseOf(pressure);
  expect(pulse && [fullText(pulse), besideText(pulse)]).toEqual(["72 a minute", ""]);
});

it("saves and reads the same reading, in its own columns only", () => {
  const { id, ...rest } = pressure;
  const row = toRow(rest);
  expect(row).toMatchObject({ systolic: 122, diastolic: 80, pulse: 72, glucose_value: null, glucose_unit: null, weight_unit: null, temperature_unit: null });
  expect(toReading({ id, ...row })).toEqual(pressure);
  const warm: Reading = { ...pressure, type: "temperature", values: [98.6], unit: "°F", pulse: null };
  expect(toRow(warm)).toMatchObject({ temperature_value: 98.6, temperature_unit: "F", pulse: null });
  // Numbers with a point come as text.
  expect(toReading({ ...({ id, ...toRow(warm) } as VitalRow), temperature_value: "98.60" })?.values).toEqual([98.6]);
  expect(toReading({ id, ...row, systolic: null })).toBeNull();
});

it("reads what was typed", () => {
  expect(readDraft(typed({ numbers: ["122", "80"], pulse: " 72 ", note: " Before breakfast " }), NOW)).toEqual({
    reading: { ...pressure, id: undefined },
  });
  const glucose = readDraft(typed({ type: "blood_glucose", numbers: ["5,4"], context: "fasting" }), NOW);
  expect("reading" in glucose && glucose.reading).toMatchObject({ values: [5.4], unit: "mmol/L", context: "fasting" });
  expect(readDraft(toDraft(pressure), NOW)).toEqual({ reading: { ...pressure, id: undefined } });
});

it("stops slips of the finger, and says nothing about health", () => {
  expect(errorsOf({ numbers: ["", "80"] })?.numbers?.[0]).toBe("Fill this in.");
  expect(errorsOf({ numbers: ["1222", "80"] })?.numbers?.[0]).toBe("Check this. In mmHg it goes from 20 to 350.");
  expect(errorsOf({ numbers: ["80", "122"] })?.numbers?.[1]).toBe("The lower one is smaller than the upper one.");
  expect(errorsOf({ numbers: ["122.5", "80"] })?.numbers?.[0]).toBe("A whole number, please.");
  expect(errorsOf({ type: "heart_rate", unit: "a minute", numbers: ["4"] })?.numbers?.[0]).toBe("Check this. It goes from 15 to 350.");
  // Dangerous, but possible. It is kept like any other.
  expect(errorsOf({ numbers: ["240", "140"], pulse: "180" })).toBeNull();
  expect(errorsOf({ numbers: ["122", "80"], time: "7" })?.time).toBe("Write it like 7:10 am.");
  expect(errorsOf({ numbers: ["122", "80"], time: "7:30 am" })?.time).toBe("That is still to come.");
});

it("draws round lines around the values", () => {
  expect(roundTicks([131, 79, 122, 80])).toEqual([60, 80, 100, 120, 140]);
  expect(roundTicks([5.4, 6.1, 5.8])).toEqual([5.4, 5.6, 5.8, 6, 6.2]);
  const same = roundTicks([72]);
  expect([same[0] < 72, same[same.length - 1] > 72, same.length < 8]).toEqual([true, true, true]);
  expect(roundTicks([0, 0]).length).toBeGreaterThan(1);
  expect(spread(0, 30, 4)).toEqual([0, 10, 20, 30]);
  expect(spread(5, 5, 4)).toEqual([5]);
  expect(nearest([10, 50, 90], 65)).toBe(1);
});

it("puts one line in one unit", () => {
  expect(inUnit(98, "mg/dL", "mmol/L")).toBeCloseTo(5.44, 2);
  expect(inUnit(98.6, "°F", "°C")).toBeCloseTo(37, 5);
  expect(inUnit(154, "lb", "kg")).toBeCloseTo(69.85, 2);
  expect(inUnit(122, "mmHg", "mmHg")).toBe(122);
});

it("makes a page with a table for each kind, safe from what was typed", () => {
  const html = vitalsHtml([{ ...pressure, note: "<b>After</b> a walk" }, { ...pressure, id: "b", type: "weight", values: [71.2], unit: "kg", pulse: null }], "Ama & Co", "Last 30 days");
  expect(html).toContain("&lt;b&gt;After&lt;/b&gt; a walk");
  expect(html).toContain("Ama &amp; Co · 2 readings · Last 30 days");
  expect(html).toContain("not a clinical document");
  expect(html.match(/<h2>/g)).toHaveLength(2);
});
