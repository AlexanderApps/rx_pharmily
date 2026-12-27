import dayjs from "dayjs";
import { formatShortDate, formatTime } from "./format-date";

export interface TimeLeft {
  state: "open" | "soon" | "over";
  /** "Closes today at 6 pm." */
  title: string;
  /** "9 days left", when there are days to spare. */
  text?: string;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Days to spare, the last 24 hours, or over. */
export function timeLeft(deadline: Date | string, now: Date = new Date()): TimeLeft {
  const end = dayjs(deadline);
  const days = end.startOf("day").diff(dayjs(now).startOf("day"), "day");
  const at = formatTime(end.toDate());

  if (!end.isAfter(now)) {
    const when = days === 0 ? `today at ${at}` : days === -1 ? "yesterday" : formatShortDate(end.toDate(), now);
    return { state: "over", title: `Closed ${when}.` };
  }
  if (end.diff(now, "hour", true) <= 24) {
    const minutes = Math.ceil(end.diff(now, "minute", true));
    return {
      state: "soon",
      title: `Closes ${days === 0 ? "today" : "tomorrow"} at ${at}.`,
      text: minutes < 60 ? `${count(minutes, "minute")} left` : undefined,
    };
  }
  return { state: "open", title: `Closes ${formatShortDate(end.toDate(), now)}, ${at}.`, text: `${count(days, "day")} left` };
}

/** For the end of a row: "Tomorrow, 5 pm" while it is close, then the date. */
export function closesIn(deadline: Date | string, now: Date = new Date()): { end: string; isSoon: boolean } {
  const { state, title } = timeLeft(deadline, now);
  if (state !== "soon") return { end: formatShortDate(deadline, now), isSoon: false };
  return { end: `${title.includes("today") ? "Today" : "Tomorrow"}, ${formatTime(deadline)}`, isSoon: true };
}
