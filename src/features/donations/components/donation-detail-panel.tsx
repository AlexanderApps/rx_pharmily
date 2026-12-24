import React from "react";
import { format as timeAgo } from "timeago.js";
import PanelField from "@/shared/components/panel-field";
import { formatShortDate } from "@/shared/utils/format-date";
import type { DonationCardData } from "@/features/donations/types/donation.types";

/** Body of the My Donations side panel. Heading, status and the Open button
 *  belong to the screen, so this is just the fields. */
const DonationDetailPanel: React.FC<{ donation: DonationCardData }> = ({ donation }) => (
  <>
    <PanelField label="Facility" value={donation.facilityName} />
    <PanelField label="Location" value={donation.location || "—"} />
    <PanelField label="Items" value={donation.itemCount} />
    <PanelField
      label="Responses"
      value={donation.responseCount > 0 ? donation.responseCount : "No responses yet"}
    />
    <PanelField
      label="Created"
      value={`${timeAgo(donation.createdAt)} · ${formatShortDate(donation.createdAt)}`}
    />
  </>
);

export default DonationDetailPanel;
