import React from "react";
import { Text } from "react-native";
import { format as timeAgo } from "timeago.js";
import { useTheme } from "@/shared/hooks/use-theme";
import { Typography } from "@/shared/constants/typography";
import PanelField from "@/shared/components/panel-field";
import { formatShortDate } from "@/shared/utils/format-date";
import { formatAmount } from "@/shared/utils/format";
import { categoryLabel } from "@/features/ads/components/ad-status-meta";
import type { Ad } from "@/features/ads/types/ads.types";

const when = (d: Date) => `${timeAgo(d)} \u00b7 ${formatShortDate(d)}`;

/** Body of the admin ad moderation side panel. Heading, status badge and the
 *  moderation buttons belong to the screen. */
const AdModerationPanel: React.FC<{ ad: Ad }> = ({ ad }) => {
  const { colors } = useTheme();
  return (
    <>
      <PanelField label="Advertiser" value={ad.advertiser.name} />
      <PanelField label="Category" value={categoryLabel(String(ad.category))} />
      {ad.fdaApprovalId ? <PanelField label="FDA approval ID" value={ad.fdaApprovalId} /> : null}
      <PanelField
        label="Ad copy"
        value={<Text style={{ ...Typography.body, color: colors.text }}>{ad.text}</Text>}
      />
      <PanelField label="Plan" value={ad.plan.name} />
      <PanelField
        label="Payment"
        value={`${ad.payment.currency} ${formatAmount(ad.payment.amountDue)} \u00b7 ${ad.payment.status}`}
      />
      <PanelField label="Created" value={when(ad.createdAt)} />
      {ad.startsAt ? <PanelField label="Starts" value={formatShortDate(ad.startsAt)} /> : null}
      {ad.expiresAt ? <PanelField label="Expires" value={formatShortDate(ad.expiresAt)} /> : null}
      {ad.statusReason ? <PanelField label="Reason on record" value={ad.statusReason} /> : null}
      {ad.reviewedByName ? (
        <PanelField
          label="Reviewed by"
          value={`${ad.reviewedByName}${ad.reviewedAt ? ` \u00b7 ${when(ad.reviewedAt)}` : ""}`}
        />
      ) : null}
    </>
  );
};

export default AdModerationPanel;
