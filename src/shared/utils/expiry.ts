import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import type { TagTone } from "@/shared/ui/tag";

dayjs.extend(customParseFormat);

const MONTHS = ["MMM YYYY", "MMMM YYYY", "MM/YYYY", "M/YYYY", "MM/YY", "M/YY", "YYYY-MM", "MMM YY"];
const DAYS = ["D MMM YYYY", "D MMMM YYYY", "D/M/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];

/**
 * What is printed on a pack, as the database keeps it: "Mar 2027", "03/27" or "14/3/2027".
 * A month alone means its last day. Null when it isn't a date.
 */
export function parseExpiry(text: string): string | null {
  const typed = text.trim().replace(/\s+/g, " ");
  const tidy = (/^\d{4}-/.test(typed) ? typed : typed.replace(/\s*[./-]\s*/g, "/"))
    .replace(/([a-z])\//i, "$1 ")
    .replace(/[a-z]+/i, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .replace("Sept ", "Sep ");
  for (const format of MONTHS) {
    const month = dayjs(tidy, format, true);
    if (month.isValid()) return month.endOf("month").format("YYYY-MM-DD");
  }
  for (const format of DAYS) {
    const day = dayjs(tidy, format, true);
    if (day.isValid()) return day.format("YYYY-MM-DD");
  }
  return null;
}

/** "Mar 2027", or the day too when it isn't the end of the month. */
export function formatExpiry(date: string): string {
  const day = dayjs(date);
  return day.format(day.date() === day.daysInMonth() ? "MMM YYYY" : "D MMM YYYY");
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** "3 months left", in the colour for how soon that is. */
export function shelfLeft(date: string, now: Date = new Date()): { label: string; tone: TagTone; isOver: boolean } {
  const today = dayjs(now).startOf("day");
  // Good until the end of that day.
  const days = dayjs(date).startOf("day").diff(today, "day");
  if (days < 0) return { label: "Expired", tone: "red", isOver: true };
  const months = dayjs(date).startOf("day").diff(today, "month");
  const label = months >= 24 ? `${count(Math.floor(months / 12), "year")} left` : months ? `${count(months, "month")} left` : days ? `${count(days, "day")} left` : "Last day";
  return { label, tone: months <= 2 ? "red" : months <= 6 ? "amber" : "green", isOver: false };
}
