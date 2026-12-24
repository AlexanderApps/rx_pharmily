import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { MediscopeStatus } from "@/features/mediscope/types/mediscope.types";

// Same label / icon / tone per status as MediscopeListCard's private
// STATUS_META. Kept in sync by hand because the card does not export its map.
export const STATUS_META: Record<
  MediscopeStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  draft: { label: "Draft", icon: "file-outline", tone: "info" },
  published: { label: "Published", icon: "eye-outline", tone: "success" },
  fulfilled: { label: "Fulfilled", icon: "trophy-outline", tone: "success" },
  closed: { label: "Closed", icon: "lock-outline", tone: "warning" },
  cancelled: { label: "Cancelled", icon: "cancel", tone: "error" },
  expired: { label: "Expired", icon: "clock-alert-outline", tone: "error" },
};
