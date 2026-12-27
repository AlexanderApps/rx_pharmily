import dayjs from "dayjs";

type DateLike = Date | string;

const time = (value: dayjs.Dayjs) => value.format(value.minute() ? "h:mm a" : "h a");

/** "4 Jan 2027" */
export const formatDate = (value: DateLike) => dayjs(value).format("D MMM YYYY");

/** "4 Jan", with the year only when it isn't this one. */
export function formatShortDate(value: DateLike, now: DateLike = new Date()): string {
  const date = dayjs(value);
  return date.format(date.year() === dayjs(now).year() ? "D MMM" : "D MMM YYYY");
}

/** "4 Jan" for the months ahead, where the year is plain. For a narrow field. */
export function formatComingDate(value: DateLike, now: DateLike = new Date()): string {
  const months = dayjs(value).diff(now, "month", true);
  return dayjs(value).format(months > -1 && months < 10 ? "D MMM" : "D MMM YYYY");
}

/** "5 pm", "5:30 pm" */
export const formatTime = (value: DateLike) => time(dayjs(value));

/** "4 Jan 2027, 5 pm" */
export const formatDateTime = (value: DateLike) => `${formatDate(value)}, ${formatTime(value)}`;

/** "5:30 pm" for today, "4 Jan, 5:30 pm" before that. For the time of a message. */
export const formatDayAndTime = (value: DateLike, now: DateLike = new Date()) =>
  dayjs(value).isSame(now, "day") ? formatTime(value) : `${formatShortDate(value, now)}, ${formatTime(value)}`;

/** The day inside a sentence: "today", "yesterday", "3 Dec". */
export function dayInText(value: DateLike, now: DateLike = new Date()): string {
  const day = dayjs(value);
  if (day.isSame(now, "day")) return "today";
  return day.isSame(dayjs(now).subtract(1, "day"), "day") ? "yesterday" : formatShortDate(value, now);
}

/** The day and the time inside a sentence: "today, 7:10 am", "3 Dec, 7 am". */
export const whenInText = (value: DateLike, now?: DateLike) => `${dayInText(value, now)}, ${formatTime(value)}`;

/** The same on its own: "Today, 7:10 am". */
export function whenLabel(value: DateLike, now?: DateLike): string {
  const words = whenInText(value, now);
  return words[0].toUpperCase() + words.slice(1);
}

/** What someone typed as a time of the day, in minutes since midnight: "7:10 am", "19.10", "7pm". */
export function parseTime(text: string): number | null {
  const [, hours, minutes = "0", half] = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i.exec(text.trim()) ?? [];
  if (!hours) return null;
  const hour = Number(hours);
  const minute = Number(minutes);
  // "7" alone could mean the morning or the evening.
  if (minute > 59 || (half ? hour < 1 || hour > 12 : hour > 23 || !/[:.]/.test(text))) return null;
  return ((half ? (hour % 12) + (half.toLowerCase() === "pm" ? 12 : 0) : hour) * 60) + minute;
}

/** Epoch ms for sorting; invalid dates sort as 0. */
export function toTime(value: DateLike): number {
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}
