import type { RequestQueueStatus } from "@/features/profile/components/request-queue-table.types";

export const REQUEST_STATUS_META: Record<
  RequestQueueStatus,
  { label: string; icon: "clock-outline" | "check-circle-outline" | "close-circle-outline"; tone: "warning" | "success" | "error" }
> = {
  pending: { label: "Pending", icon: "clock-outline", tone: "warning" },
  approved: { label: "Approved", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
};
