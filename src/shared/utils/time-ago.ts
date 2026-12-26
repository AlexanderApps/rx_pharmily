import dayjs from "dayjs";
import { formatShortDate } from "./format-date";

/** "Just now", "5 min", "2 h", "Yesterday", then the date. */
export function timeAgo(value: Date | string, now: Date = new Date()): string {
  const then = dayjs(value);
  const minutes = dayjs(now).diff(then, "minute");
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min`;
  if (then.isSame(now, "day") || minutes < 6 * 60) return `${Math.floor(minutes / 60)} h`;
  if (then.isSame(dayjs(now).subtract(1, "day"), "day")) return "Yesterday";
  return formatShortDate(value, now);
}
