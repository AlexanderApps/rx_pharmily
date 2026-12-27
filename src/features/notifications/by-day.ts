import dayjs from "dayjs";
import { formatShortDate, formatTime } from "@/shared/utils/format-date";
import { timeAgo } from "@/shared/utils/time-ago";
import type { NoticeItem } from "./api";

export interface NoticeDay {
  label: "Today" | "Yesterday" | "Earlier";
  /** `time` says as much as its heading leaves open: "3 h", "4:20 pm" or "23 Dec". */
  notices: (NoticeItem & { time: string })[];
}

export function byDay(notices: NoticeItem[], now = new Date()): NoticeDay[] {
  const today = dayjs(now).startOf("day");
  const days: NoticeDay[] = [];
  for (const notice of notices) {
    const then = dayjs(notice.createdAt);
    const label = !then.isBefore(today) ? "Today" : !then.isBefore(today.subtract(1, "day")) ? "Yesterday" : "Earlier";
    const time =
      label === "Today"
        ? timeAgo(notice.createdAt, now)
        : label === "Yesterday"
          ? formatTime(notice.createdAt)
          : formatShortDate(notice.createdAt, now);
    const last = days.at(-1);
    if (last?.label === label) last.notices.push({ ...notice, time });
    else days.push({ label, notices: [{ ...notice, time }] });
  }
  return days;
}
