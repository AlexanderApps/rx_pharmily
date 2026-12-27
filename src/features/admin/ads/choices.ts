import type { Ad } from "@/features/ads/api";
import type { ShownAdStatus } from "@/features/ads/types/ads.types";
import type { AdAction } from "./api";

export interface AdChoice {
  action: AdAction;
  label: string;
  kind: "main" | "danger" | "outline";
  needsNote?: boolean;
  said: string;
}

const REJECT: AdChoice = { action: "reject", label: "Reject", kind: "danger", needsNote: true, said: "The advertiser hears what to change" };
const APPROVE: AdChoice = { action: "approve", label: "Approve", kind: "main", said: "The ad is live" };
const IGNORE: AdChoice = { action: "ignore", label: "Leave it as it is", kind: "outline", said: "The reports are closed" };
const SUSPEND: AdChoice = { action: "suspend", label: "Suspend", kind: "danger", needsNote: true, said: "The ad is taken down for now" };
const BAN: AdChoice = { action: "ban", label: "Ban", kind: "danger", needsNote: true, said: "The ad is banned" };
const SHOW: AdChoice = { action: "show", label: "Show it again", kind: "main", said: "The ad is live again" };

const BY_STATUS: Partial<Record<ShownAdStatus, AdChoice[]>> = {
  unpaid: [REJECT],
  unpayable: [REJECT],
  pending: [REJECT, APPROVE],
  approved: [SUSPEND, BAN],
  inactive: [BAN],
  suspended: [BAN, SHOW],
  banned: [SHOW],
};

/** What an admin can do with an ad, by where it stands. */
export function choicesFor({ status, endsAt }: Pick<Ad, "status" | "endsAt">, reportCount: number, now = Date.now()): AdChoice[] {
  // The days that were paid for don't come back.
  const isOver = !!endsAt && new Date(endsAt).getTime() <= now;
  return [...(reportCount ? [IGNORE] : []), ...(BY_STATUS[status] ?? []).filter((choice) => !(isOver && choice === SHOW))];
}

/** What happens, before anyone presses. */
export function effectOf(status: ShownAdStatus, days: number): string | null {
  if (status === "pending") return `It goes live at once, for ${days} days.`;
  if (status === "unpaid") return "It isn’t paid yet, so it can’t be approved.";
  if (status === "unpayable") return "Its payment was cancelled, so it can’t be approved.";
  if (status === "approved") return "Suspended or banned, nobody sees it any more. The advertiser reads why. You can show it again.";
  if (status === "suspended" || status === "banned") return "The days it was paid for keep running.";
  return null;
}
