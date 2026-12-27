import { formatShortDate } from "@/shared/utils/format-date";
import { timeAgoInText } from "@/shared/utils/time-ago";
import type { MyAd } from "./api";

const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`;

/** What it waits for, or how it is doing. */
export function footOf({ status, reason, createdAt, endsAt, likes, comments }: MyAd): string {
  const until = endsAt ? `Until ${formatShortDate(endsAt)}` : "";
  switch (status) {
    case "unpaid":
      return "Goes to review once you have paid";
    case "pending":
      return `Sent ${timeAgoInText(createdAt)}`;
    case "approved":
      return [until, `${plural(likes, "like")}, ${plural(comments, "comment")}`].filter(Boolean).join(" · ");
    case "inactive":
      return until;
    case "ended":
      return endsAt ? `Ended ${formatShortDate(endsAt)}` : "";
    default:
      return reason ?? "";
  }
}
