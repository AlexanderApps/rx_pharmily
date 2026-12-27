import dayjs from "dayjs";
import { formatShortDate } from "@/shared/utils/format-date";
import type { Message } from "./api";
import type { Outgoing } from "./outbox";

export interface ThreadRow extends Message {
  isMine: boolean;
  /** Over the first one of a day: "Today", "Yesterday", "20 Dec". */
  day?: string;
  /** Over the first of several by the same person, where more than two people talk. */
  isFirst: boolean;
  /** Under the last of several sent close together. */
  isLast: boolean;
  outgoing?: Outgoing;
}

const CLOSE = 5;

function dayOf(value: string, now: Date): string {
  const days = dayjs(now).startOf("day").diff(dayjs(value).startOf("day"), "day");
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : formatShortDate(value, now);
}

/** Newest first, as the list has them. What is still on its way comes first of all. */
export function toRows(messages: Message[], waiting: Outgoing[], userId: string, now = new Date()): ThreadRow[] {
  const arrived = new Set(messages.map((message) => message.id));
  const all: (Message & { outgoing?: Outgoing })[] = [
    ...waiting
      .filter((one) => !arrived.has(one.id))
      .map((one) => ({ ...one, senderId: userId, sender: "", isDeleted: false, outgoing: one }))
      .reverse(),
    ...messages,
  ];
  return all.map((message, index) => {
    const older = all[index + 1];
    const newer = all[index - 1];
    const day = dayOf(message.createdAt, now);
    const isWith = (other: Message | undefined) =>
      !!other &&
      other.senderId === message.senderId &&
      dayOf(other.createdAt, now) === day &&
      Math.abs(dayjs(other.createdAt).diff(message.createdAt, "minute")) < CLOSE;
    return {
      ...message,
      isMine: message.senderId === userId,
      day: older && dayOf(older.createdAt, now) === day ? undefined : day,
      isFirst: !isWith(older),
      isLast: !isWith(newer) || !!message.outgoing?.hasFailed,
    };
  });
}
