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

/** Body of the My Ads side panel. Heading, status and the action buttons
 *  belong to the screen, so this is just the fields. */
const AdDetailPanel: React.FC<{ ad: Ad }> = ({ ad }) => {
  const { colors } = useTheme();
  return (
    <>
      {ad.statusReason ? (
        <PanelField
          label="Review note"
          value={<Text style={{ ...Typography.body, color: colors.error }}>{ad.statusReason}</Text>}
        />
      ) : null}
      <PanelField label="Category" value={categoryLabel(String(ad.category))} />
      <PanelField label="Plan" value={ad.plan.name} />
      <PanelField
        label="Payment"
        value={`${ad.payment.currency} ${formatAmount(ad.payment.amountDue)} · ${ad.payment.status}`}
      />
      <PanelField label="Likes / dislikes" value={`${ad.likeCount} / ${ad.dislikeCount}`} />
      <PanelField label="Comments" value={ad.commentCount > 0 ? ad.commentCount : "No comments yet"} />
      <PanelField label="Created" value={`${timeAgo(ad.createdAt)} · ${formatShortDate(ad.createdAt)}`} />
      {ad.expiresAt ? <PanelField label="Expires" value={formatShortDate(ad.expiresAt)} /> : null}
    </>
  );
};

export default AdDetailPanel;
