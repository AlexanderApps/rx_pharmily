import dayjs from "dayjs";

/** The days a month page shows: whole weeks from Monday, so 28, 35 or 42 of them. */
export function monthDays(month: Date): Date[] {
  const first = dayjs(month).startOf("month");
  const lead = (first.day() + 6) % 7;
  const total = Math.ceil((lead + first.daysInMonth()) / 7) * 7;
  return Array.from({ length: total }, (_, index) => first.add(index - lead, "day").toDate());
}

export const isSameDay = (a: Date | null, b: Date | null) => !!a && !!b && dayjs(a).isSame(b, "day");
export const isSameMonth = (a: Date, b: Date) => dayjs(a).isSame(b, "month");

/** Compares days only: a limit of today at 5 pm still allows all of today. */
export function isDayAllowed(day: Date, min?: Date, max?: Date): boolean {
  if (min && dayjs(day).isBefore(min, "day")) return false;
  if (max && dayjs(day).isAfter(max, "day")) return false;
  return true;
}

const MOVES: Record<string, [number, "day" | "month"]> = {
  ArrowLeft: [-1, "day"],
  ArrowRight: [1, "day"],
  ArrowUp: [-7, "day"],
  ArrowDown: [7, "day"],
  PageUp: [-1, "month"],
  PageDown: [1, "month"],
};

/** Where an arrow key lands, or null if the key means nothing here. */
export function moveDay(day: Date, key: string): Date | null {
  const move = MOVES[key];
  return move ? dayjs(day).add(move[0], move[1]).toDate() : null;
}

/** Puts one day and another moment's time together. */
export function withTimeOf(day: Date, time: Date): Date {
  return dayjs(day).hour(time.getHours()).minute(time.getMinutes()).second(0).millisecond(0).toDate();
}

export const addMinutes = (value: Date, minutes: number) => dayjs(value).add(minutes, "minute").toDate();
export const addMonths = (value: Date, months: number) => dayjs(value).add(months, "month").toDate();
export const atHour = (day: Date, hour: number) => dayjs(day).hour(hour).minute(0).second(0).millisecond(0).toDate();
