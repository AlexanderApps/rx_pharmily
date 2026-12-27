import { timeLeft } from "@/shared/utils/time-left";
import type { Poll } from "./api";

export const isPollOver = ({ closesAt }: Poll, now = new Date()): boolean => !!closesAt && new Date(closesAt) <= now;

export const votesIn = ({ choices }: Poll): number => choices.reduce((sum, one) => sum + one.votes, 0);

export const percentOf = (votes: number, all: number): number => (all ? Math.round((votes / all) * 100) : 0);

/** "29 votes · 2 days left", or what voting does while the result is still hidden. */
export function pollNote(poll: Poll, now = new Date()): string {
  const count = votesIn(poll);
  const votes = `${count} ${count === 1 ? "vote" : "votes"}`;
  if (isPollOver(poll, now)) return `${votes} · closed`;
  const start = poll.mine ? votes : "Vote to see the result";
  if (!poll.closesAt) return start;
  const { title, text } = timeLeft(poll.closesAt, now);
  return `${start} · ${text ?? title.replace(/^C/, "c").replace(/\.$/, "")}`;
}
