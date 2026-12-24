import type React from "react";
import type Badge from "@/shared/components/badge";
import type { BadgeTone } from "@/shared/components/badge";
import type { JobStatus } from "@/features/rxjobs/types/rxjobs.types";

export const STATUS_META: Record<
  JobStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  open: { label: "Open", icon: "eye-outline", tone: "success" },
  // "closed" is a normal ending (e.g. position filled); "cancelled" means
  // the poster withdrew it, so only the latter reads as an error.
  closed: { label: "Closed", icon: "lock-outline", tone: "neutral" },
  cancelled: { label: "Cancelled", icon: "close-circle-outline", tone: "error" },
};
