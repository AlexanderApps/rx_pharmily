import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ApplicationStatus } from "@/features/rxjobs/types/rxjobs.types";

export const APPLICATION_STATUS_META: Record<
  ApplicationStatus,
  { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; tone: "success" | "warning" | "error" | "info" }
> = {
  submitted: { label: "Submitted", icon: "email-outline", tone: "info" },
  reviewing: { label: "Reviewing", icon: "eye-outline", tone: "warning" },
  shortlisted: { label: "Shortlisted", icon: "star-outline", tone: "success" },
  hired: { label: "Hired", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
};
