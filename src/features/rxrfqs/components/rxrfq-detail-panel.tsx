import React from "react";
import { format as timeAgo } from "timeago.js";
import PanelField from "@/shared/components/panel-field";
import { formatShortDate } from "@/shared/utils/format-date";
import type { RxRfqCardData } from "@/features/rxrfqs/types/rxrfqs.types";

/** Body of the My RxRFQs side panel. Heading, status and the Open button
 *  belong to the screen, so this is just the fields. */
const RxRfqDetailPanel: React.FC<{ rfq: RxRfqCardData }> = ({ rfq }) => (
  <>
    <PanelField label="Facility" value={rfq.facilityName} />
    <PanelField label="Location" value={rfq.facilityLocation || "—"} />
    <PanelField label="Items" value={rfq.productCount} />
    <PanelField
      label="Responses"
      value={rfq.responseCount > 0 ? rfq.responseCount : "No responses yet"}
    />
    <PanelField
      label="Submission deadline"
      value={`${timeAgo(rfq.submissionDeadline)} · ${formatShortDate(rfq.submissionDeadline)}`}
    />
    <PanelField
      label="Published"
      value={`${timeAgo(rfq.publishedAt)} · ${formatShortDate(rfq.publishedAt)}`}
    />
  </>
);

export default RxRfqDetailPanel;
