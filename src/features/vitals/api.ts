import { useQuery, type QueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { KINDS, pulseOf, type GlucoseContext, type Reading, type VitalType } from "./kinds";

export interface VitalRow {
  id: string;
  type: VitalType;
  recorded_at: string;
  notes: string | null;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  glucose_value: number | string | null;
  glucose_unit: string | null;
  glucose_context: GlucoseContext | null;
  heart_rate_value: number | null;
  temperature_value: number | string | null;
  temperature_unit: "C" | "F" | null;
  weight_value: number | string | null;
  weight_unit: string | null;
  oxygen_saturation_value: number | null;
}

const COLUMNS =
  "id, type, recorded_at, notes, systolic, diastolic, pulse, glucose_value, glucose_unit, glucose_context, heart_rate_value, temperature_value, temperature_unit, weight_value, weight_unit, oxygen_saturation_value";

function numbersOf(row: VitalRow): [values: (number | string | null)[], unit: string] {
  switch (row.type) {
    case "blood_pressure":
      return [[row.systolic, row.diastolic], "mmHg"];
    case "blood_glucose":
      return [[row.glucose_value], row.glucose_unit ?? "mg/dL"];
    case "heart_rate":
      return [[row.heart_rate_value], "a minute"];
    case "temperature":
      return [[row.temperature_value], row.temperature_unit === "F" ? "°F" : "°C"];
    case "weight":
      return [[row.weight_value], row.weight_unit ?? "kg"];
    case "oxygen_saturation":
      return [[row.oxygen_saturation_value], "%"];
  }
}

/** Null for one without its number, which only the previous app could save. */
export function toReading(row: VitalRow): Reading | null {
  const [numbers, unit] = numbersOf(row);
  if (numbers.some((value) => value === null)) return null;
  return {
    id: row.id,
    type: row.type,
    at: row.recorded_at,
    values: numbers.map(Number),
    unit,
    pulse: row.pulse,
    context: row.glucose_context,
    note: row.notes ?? "",
  };
}

export function toRow({ type, at, values: [first, second], unit, pulse, context, note }: Omit<Reading, "id">): Omit<VitalRow, "id"> {
  const only = <T,>(wanted: VitalType, value: T) => (type === wanted ? value : null);
  return {
    type,
    recorded_at: at,
    notes: note.trim() || null,
    systolic: only("blood_pressure", first),
    diastolic: only("blood_pressure", second),
    pulse: only("blood_pressure", pulse),
    glucose_value: only("blood_glucose", first),
    glucose_unit: only("blood_glucose", unit),
    glucose_context: only("blood_glucose", context),
    heart_rate_value: only("heart_rate", first),
    temperature_value: only("temperature", first),
    temperature_unit: only("temperature", unit === "°F" ? "F" : "C"),
    weight_value: only("weight", first),
    weight_unit: only("weight", unit),
    oxygen_saturation_value: only("oxygen_saturation", first),
  };
}

const isReading = (reading: Reading | null): reading is Reading => !!reading;

export type Period = "7" | "30" | "90" | "365" | "all";

export const PERIODS: { value: Period; label: string }[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 3 months" },
  { value: "365", label: "Last 12 months" },
  { value: "all", label: "Everything" },
];

/** The server gives no more at once. Three a day for a year is more than that, so the newest count. */
export const MOST_READINGS = 1000;

const vitalKeys = {
  all: (userId: string) => ["vitals", userId] as const,
  list: (userId: string, type: VitalType | null, period: Period) => [...vitalKeys.all(userId), "list", type, period] as const,
  latest: (userId: string) => [...vitalKeys.all(userId), "latest"] as const,
  one: (userId: string, id: string) => [...vitalKeys.all(userId), "one", id] as const,
};

const WITH_PULSE = "type.eq.heart_rate,and(type.eq.blood_pressure,pulse.not.is.null)";

const newest = (userId: string) =>
  supabase.from("vital_readings").select(COLUMNS).eq("user_id", userId).order("recorded_at", { ascending: false }).order("id");

/** Newest first. Without a type it is all of them, and a pulse also comes from a blood pressure. */
export const useReadings = (userId: string, type: VitalType | null, period: Period, isWanted = true) =>
  useQuery({
    queryKey: vitalKeys.list(userId, type, period),
    queryFn: async ({ signal }): Promise<Reading[]> => {
      let query = newest(userId).limit(MOST_READINGS);
      if (type === "heart_rate") query = query.or(WITH_PULSE);
      else if (type) query = query.eq("type", type);
      if (period !== "all") query = query.gte("recorded_at", dayjs().subtract(Number(period), "day").startOf("day").toISOString());
      const rows = await run<VitalRow[]>("readings", query.abortSignal(signal));
      const readings = rows.map(toReading).filter(isReading);
      return type === "heart_rate" ? readings.map(pulseOf).filter(isReading) : readings;
    },
    enabled: isWanted,
  });

/** The last one of each kind. */
export const useLatest = (userId: string) =>
  useQuery({
    queryKey: vitalKeys.latest(userId),
    queryFn: async ({ signal }) => {
      const found = await Promise.all(
        KINDS.map(async ({ type }) => {
          const query = newest(userId).limit(1);
          const [row] = await run<VitalRow[]>(
            `last ${type}`,
            (type === "heart_rate" ? query.or(WITH_PULSE) : query.eq("type", type)).abortSignal(signal),
          );
          const reading = row ? toReading(row) : null;
          return [type, reading && type === "heart_rate" ? pulseOf(reading) : reading] as const;
        }),
      );
      return Object.fromEntries(found) as Record<VitalType, Reading | null>;
    },
  });

export const useReading = (userId: string, id: string | undefined) =>
  useQuery({
    queryKey: vitalKeys.one(userId, id ?? ""),
    queryFn: async ({ signal }) => {
      const query = supabase.from("vital_readings").select(COLUMNS).eq("user_id", userId).eq("id", id ?? "");
      const row = await run<VitalRow | null>("reading", query.abortSignal(signal).maybeSingle());
      const reading = row ? toReading(row) : null;
      if (!reading) throw new AppError("not-found", "reading: no such reading");
      return reading;
    },
    enabled: !!id,
  });

export const refreshVitals = (client: QueryClient, userId: string) => client.invalidateQueries({ queryKey: vitalKeys.all(userId) });

export async function saveReading({ id, ...reading }: Reading, userId: string, isNew: boolean): Promise<void> {
  const row = toRow(reading);
  if (isNew) await addRow("vital_readings", "new reading", { id, user_id: userId, ...row });
  else await changeRow("vital_readings", "change reading", id, { ...row });
}

export async function deleteReading(id: string): Promise<void> {
  const rows = await run<{ id: string }[]>("delete reading", supabase.from("vital_readings").delete().eq("id", id).select("id"));
  if (!rows.length) throw new AppError("not-found", "delete reading: no row changed");
}
