import type { IconName } from "@/shared/ui/icon";

// RxVitals only keeps what people measure. It never says what a number means: no "normal",
// "high" or "low", no colour by value and no warnings. That is for a doctor or pharmacist.

/** Named as in the database. */
export type VitalType = "blood_pressure" | "blood_glucose" | "heart_rate" | "temperature" | "weight" | "oxygen_saturation";
export type GlucoseContext = "fasting" | "random" | "post_meal";

export interface VitalKind {
  type: VitalType;
  label: string;
  icon: IconName;
  /** The first is used until someone chooses another. */
  units: string[];
  /** What is typed, in order: two numbers for blood pressure, and one for the rest. */
  numbers: string[];
  isWhole: boolean;
  /** Outside of these it is a slip of the finger. They say nothing about health. */
  limits: Record<string, [least: number, most: number]>;
}

export const KINDS: VitalKind[] = [
  {
    type: "blood_pressure",
    label: "Blood pressure",
    icon: "heart-pulse",
    units: ["mmHg"],
    numbers: ["Upper", "Lower"],
    isWhole: true,
    limits: { mmHg: [20, 350] },
  },
  {
    type: "blood_glucose",
    label: "Glucose",
    icon: "water-outline",
    units: ["mmol/L", "mg/dL"],
    numbers: ["Glucose"],
    isWhole: false,
    limits: { "mmol/L": [0.5, 80], "mg/dL": [9, 1500] },
  },
  { type: "heart_rate", label: "Pulse", icon: "pulse", units: ["a minute"], numbers: ["Pulse"], isWhole: true, limits: { "a minute": [15, 350] } },
  {
    type: "temperature",
    label: "Temperature",
    icon: "thermometer",
    units: ["°C", "°F"],
    numbers: ["Temperature"],
    isWhole: false,
    limits: { "°C": [20, 46], "°F": [68, 115] },
  },
  {
    type: "weight",
    label: "Weight",
    icon: "scale-bathroom",
    units: ["kg", "lb"],
    numbers: ["Weight"],
    isWhole: false,
    limits: { kg: [0.3, 650], lb: [0.6, 1430] },
  },
  { type: "oxygen_saturation", label: "Oxygen", icon: "lungs", units: ["%"], numbers: ["Oxygen"], isWhole: true, limits: { "%": [1, 100] } },
];

export const kindOf = (type: VitalType): VitalKind => KINDS.find((kind) => kind.type === type) ?? KINDS[0];

export const CONTEXTS: { value: GlucoseContext; label: string }[] = [
  { value: "fasting", label: "Fasting" },
  { value: "post_meal", label: "After a meal" },
  { value: "random", label: "Any time" },
];

export interface Reading {
  id: string;
  /** How it was saved. A pulse can come with a blood pressure. */
  type: VitalType;
  /** When it was measured. */
  at: string;
  values: number[];
  unit: string;
  /** Measured together with the blood pressure. */
  pulse: number | null;
  context: GlucoseContext | null;
  note: string;
}

/** "122/80", "5.4 mmol/L", "98%". Without its unit where that is plain. */
export function shortText({ type, values, unit }: Pick<Reading, "type" | "values" | "unit">): string {
  const numbers = values.map(String).join("/");
  if (type === "blood_pressure" || unit === "a minute") return numbers;
  return /^[%°]/.test(unit) ? `${numbers}${unit}` : `${numbers} ${unit}`;
}

/** "122/80 mmHg", "72 a minute" */
export const fullText = (reading: Pick<Reading, "type" | "values" | "unit">): string =>
  reading.type === "blood_pressure" || reading.unit === "a minute" ? `${shortText(reading)} ${reading.unit}` : shortText(reading);

/** The pulse that came with a blood pressure, as a reading of its own. Null when it has none. */
export function pulseOf(reading: Reading): Reading | null {
  if (reading.type === "heart_rate") return reading;
  return reading.pulse === null ? null : { ...reading, values: [reading.pulse], unit: "a minute" };
}

/** What stands beside the number: the pulse, or when the glucose was measured. */
export function besideText({ type, unit, pulse, context }: Reading): string {
  if (type === "blood_pressure" && unit !== "a minute") return pulse === null ? "" : `${pulse} a minute`;
  return CONTEXTS.find(({ value }) => value === context)?.label ?? "";
}

const FACTORS: Record<string, (value: number) => number> = {
  "mg/dL>mmol/L": (value) => value / 18.016,
  "mmol/L>mg/dL": (value) => value * 18.016,
  "°F>°C": (value) => ((value - 32) * 5) / 9,
  "°C>°F": (value) => (value * 9) / 5 + 32,
  "lb>kg": (value) => value * 0.45359237,
  "kg>lb": (value) => value / 0.45359237,
};

/** One line in a chart can only have one unit. The table keeps what they typed. */
export const inUnit = (value: number, from: string, to: string): number => FACTORS[`${from}>${to}`]?.(value) ?? value;
