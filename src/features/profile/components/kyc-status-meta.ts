import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { KycStatus } from "@/features/profile/types/profile.types";

// Same label / icon / tone per status as KycStatusBadge's private STATUS_META.
// Kept in sync by hand because that component does not export its map.
export const KYC_STATUS_META: Record<
  KycStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  unverified: { label: "Not Verified", icon: "shield-outline", tone: "info" },
  pending: { label: "Pending Review", icon: "clock-outline", tone: "warning" },
  verified: { label: "Verified", icon: "shield-check", tone: "success" },
  rejected: { label: "Rejected", icon: "shield-alert-outline", tone: "error" },
};
