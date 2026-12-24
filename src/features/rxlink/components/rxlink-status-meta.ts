import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { RxLinkStatus } from "@/features/rxlink/types/rxlink.types";

// Same label / icon / tone per status as RxLinkRequestCard's private
// STATUS_META. Kept in sync by hand because the card does not export its map.
export const STATUS_META: Record<
  RxLinkStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  pending: { label: "Awaiting response", icon: "clock-outline", tone: "warning" },
  acknowledged: { label: "Being worked on", icon: "eye-check-outline", tone: "info" },
  responded: { label: "Responded", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
  resolved: { label: "Resolved", icon: "archive-check-outline", tone: "info" },
};
