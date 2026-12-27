import dayjs from "dayjs";
import { formatTime, parseTime } from "@/shared/utils/format-date";
import { kindOf, type GlucoseContext, type Reading, type VitalType } from "./kinds";

/** What is in the form, as it was typed. */
export interface Draft {
  type: VitalType;
  numbers: string[];
  unit: string;
  pulse: string;
  context: GlucoseContext | null;
  day: Date;
  time: string;
  note: string;
}

export interface DraftErrors {
  numbers?: (string | undefined)[];
  pulse?: string;
  day?: string;
  time?: string;
}

/** `units` is what they used last. */
export function emptyDraft(type: VitalType, units: Partial<Record<VitalType, string>> = {}, now = new Date()): Draft {
  return {
    type,
    numbers: kindOf(type).numbers.map(() => ""),
    unit: units[type] ?? kindOf(type).units[0],
    pulse: "",
    context: null,
    day: now,
    // To the minute, also on the hour, so that people see how to write it.
    time: dayjs(now).format("h:mm a"),
    note: "",
  };
}

export const toDraft = ({ type, values, unit, pulse, context, at, note }: Reading): Draft => ({
  type,
  numbers: values.map(String),
  unit,
  pulse: pulse === null ? "" : String(pulse),
  context,
  day: new Date(at),
  time: formatTime(at),
  note,
});

/** "5,4" is how many people write it. */
function toNumber(text: string): number | null {
  const plain = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null;
}

function problemWith(text: string, unit: string, [least, most]: [number, number], isWhole: boolean): string | undefined {
  if (!text.trim()) return "Fill this in.";
  const value = toNumber(text);
  if (value === null) return "Only a number, please.";
  if (value < least || value > most) return `Check this. ${unit === "%" ? "It goes" : `In ${unit} it goes`} from ${least} to ${most}.`;
  return isWhole && !Number.isInteger(value) ? "A whole number, please." : undefined;
}

/** The reading, or what has to be put right first. */
export function readDraft(draft: Draft, now = new Date()): { reading: Omit<Reading, "id"> } | { errors: DraftErrors } {
  const { type, unit } = draft;
  const { limits, isWhole } = kindOf(type);
  const isPressure = type === "blood_pressure";
  // "In a minute it goes from 15" says nothing.
  const word = unit === "a minute" ? "%" : unit;
  const numbers = draft.numbers.map((text) => problemWith(text, word, limits[unit] ?? [0, 9999], isWhole));
  const values = draft.numbers.map((text) => toNumber(text) ?? 0);
  if (isPressure && !numbers[0] && !numbers[1] && values[1] >= values[0]) numbers[1] = "The lower one is smaller than the upper one.";
  const pulse =
    isPressure && draft.pulse.trim() ? problemWith(draft.pulse, "%", kindOf("heart_rate").limits["a minute"], true) : undefined;

  const minutes = parseTime(draft.time);
  const at = dayjs(draft.day).startOf("day").add(minutes ?? 0, "minute");
  const time = minutes === null ? "Write it like 7:10 am." : undefined;
  // A clock that is a minute ahead is no reason to stop someone.
  const isToCome = minutes !== null && at.diff(now, "minute") > 1;
  const errors: DraftErrors = {
    ...(numbers.some(Boolean) ? { numbers } : {}),
    ...(pulse ? { pulse } : {}),
    ...(time || isToCome ? { time: time ?? "That is still to come." } : {}),
  };
  if (Object.keys(errors).length) return { errors };
  return {
    reading: {
      type,
      at: at.toISOString(),
      values,
      unit,
      pulse: isPressure ? toNumber(draft.pulse) : null,
      context: type === "blood_glucose" ? draft.context : null,
      note: draft.note.trim(),
    },
  };
}
