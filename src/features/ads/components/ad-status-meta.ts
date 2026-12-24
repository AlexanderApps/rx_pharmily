import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { AdStatus } from "@/features/ads/types/ads.types";

// Same label / icon per status as AdStatusPill's private STATUS_META, with
// the pill's colour choice expressed as a Badge tone. Kept in sync by hand
// because the pill does not export its map.
export const STATUS_META: Record<
  AdStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  pending: { label: "Pending Review", icon: "clock-outline", tone: "warning" },
  approved: { label: "Live", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
  suspended: { label: "Suspended", icon: "pause-circle-outline", tone: "error" },
  banned: { label: "Banned", icon: "cancel", tone: "error" },
  inactive: { label: "Paused", icon: "pause-circle-outline", tone: "neutral" },
  closed: { label: "Closed", icon: "archive-outline", tone: "neutral" },
};

export const categoryLabel = (category: string) =>
  category.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
