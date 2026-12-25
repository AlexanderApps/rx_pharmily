import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { RxRfqResponseStatusType } from "@/features/rxrfqs/types/rxrfqs.types";

export const RESPONSE_STATUS_META: Record<
  RxRfqResponseStatusType,
  { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; tone: "success" | "warning" | "error" | "info" }
> = {
  draft: { label: "Draft", icon: "pencil-outline", tone: "warning" },
  submitted: { label: "Submitted", icon: "send-outline", tone: "info" },
  underReview: { label: "Under Review", icon: "eye-outline", tone: "info" },
  accepted: { label: "Accepted", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
};
