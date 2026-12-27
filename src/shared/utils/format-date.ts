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

/** Epoch ms for sorting; invalid dates sort as 0. */
export function toTime(value: DateLike): number {
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}
