import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { DonationResponseStatus } from "@/features/donations/types/donation.types";

export const CLAIM_STATUS_META: Record<
  DonationResponseStatus,
  { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; tone: "success" | "warning" | "error" }
> = {
  pending: { label: "Pending", icon: "clock-outline", tone: "warning" },
  approved: { label: "Approved", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
};
