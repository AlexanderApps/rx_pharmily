import type { KycStatus } from "@/features/profile/types/profile.types";
import { Banner } from "@/shared/ui/banner";
import { formatShortDate } from "@/shared/utils/format-date";

interface StandingProps {
  verification: KycStatus;
  sentAt: string | null;
  decidedAt: string | null;
  /** Why the documents were not accepted. */
  reason: string | null;
  /** "You are", "Aburi Pharmacy is" */
  subject: string;
}

/** Where it stands now. Nothing before the first time. */
export function Standing({ verification, sentAt, decidedAt, reason, subject }: StandingProps) {
  if (verification === "rejected") {
    return (
      <Banner
        tone="red"
        icon="alert-circle-outline"
        title="Your documents were not accepted"
        text={reason ?? "Look at them again, and send better photos."}
        isTall
      />
    );
  }
  if (verification === "pending") {
    return (
      <Banner
        tone="amber"
        icon="clock-outline"
        title="Your documents are being checked"
        text={`${sentAt ? `Sent ${formatShortDate(sentAt)}. ` : ""}It takes 1 to 2 business days.`}
        isTall
      />
    );
  }
  if (verification === "verified") {
    return (
      <Banner
        tone="green"
        icon="shield-check-outline"
        title={`${subject} verified`}
        text={decidedAt ? `Since ${formatShortDate(decidedAt)}.` : undefined}
        isTall
      />
    );
  }
  return null;
}
