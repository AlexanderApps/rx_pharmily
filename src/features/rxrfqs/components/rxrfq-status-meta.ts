import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { RxRfqStatusType } from "@/features/rxrfqs/types/rxrfqs.types";

// Same label / icon / tone per status as RxRfqCard's private STATUS_META
// (the badge the My RxRFQs card shows today). Badge's tones are the same
// success / warning / error / info set the card resolves from the theme.
// Kept in sync by hand because the card does not export its map.
export const STATUS_META: Record<
  RxRfqStatusType,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  draft: { label: "Draft", icon: "file-outline", tone: "info" },
  published: { label: "Published", icon: "eye-outline", tone: "success" },
  closed: { label: "Closed", icon: "lock-outline", tone: "warning" },
  awarded: { label: "Awarded", icon: "trophy-outline", tone: "success" },
  cancelled: { label: "Cancelled", icon: "cancel", tone: "error" },
  expired: { label: "Expired", icon: "clock-alert-outline", tone: "error" },
};
