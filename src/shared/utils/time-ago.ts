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

/** How long something waits: "5 min", "6 h", "1 day", "12 days". */
export function waitingFor(since: Date | string, now: Date = new Date()): string {
  const minutes = Math.max(dayjs(now).diff(since, "minute"), 1);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/** The same inside a sentence: "Posted 5 min ago", "Posted yesterday", "Posted 20 Dec". */
export function timeAgoInText(value: Date | string, now?: Date): string {
  const words = timeAgo(value, now);
  if (/^\d+ (min|h)$/.test(words)) return `${words} ago`;
  return /^[A-Z]/.test(words) ? words[0].toLowerCase() + words.slice(1) : words;
}

/** The same on its own, such as under a title: "5 min ago", "Yesterday", "20 Dec". */
export function timeAgoLabel(value: Date | string, now?: Date): string {
  const words = timeAgoInText(value, now);
  return words[0].toUpperCase() + words.slice(1);
}
