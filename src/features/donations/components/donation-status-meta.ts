import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { DonationStatus } from "@/features/donations/types/donation.types";

// Same label / icon / tone per status as DonationListCard's private
// STATUS_META. Kept in sync by hand because the card does not export its map.
export const STATUS_META: Record<
  DonationStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  opened: { label: "Open", icon: "eye-outline", tone: "success" },
  hidden: { label: "Hidden", icon: "eye-off-outline", tone: "warning" },
  closed: { label: "Closed", icon: "lock-outline", tone: "error" },
};
