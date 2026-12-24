import React from "react";
import { format as timeAgo } from "timeago.js";
import PanelField from "@/shared/components/panel-field";
import { formatShortDate } from "@/shared/utils/format-date";
import type { RxLinkRequest } from "@/features/rxlink/types/rxlink.types";

const when = (d: Date) => `${timeAgo(d)} \u00b7 ${formatShortDate(d)}`;

/** Body of the admin RxLink side panel. Metadata only: the requester's
 *  comment and the prescription images are opened from the request detail
 *  screen, not shown in a list context. */
const RxLinkRequestPanel: React.FC<{ request: RxLinkRequest }> = ({ request }) => (
  <>
    <PanelField label="Requester" value={request.createdByName} />
    <PanelField label="Requested" value={when(request.createdAt)} />
    {request.acknowledgedAt ? (
      <PanelField
        label="Acknowledged"
        value={`${request.acknowledgedByName ?? "\u2014"} \u00b7 ${when(request.acknowledgedAt)}`}
      />
    ) : null}
    {request.respondedAt ? (
      <PanelField
        label="Responded"
        value={`${request.respondedByName ?? "\u2014"} \u00b7 ${when(request.respondedAt)}`}
      />
    ) : null}
    {request.status === "rejected" && request.rejectionReason ? (
      <PanelField label="Rejection reason" value={request.rejectionReason} />
    ) : null}
    {request.adminClosedAt ? (
      <PanelField
        label="Closed by admin"
        value={`${request.adminClosedByName ?? "\u2014"} \u00b7 ${when(request.adminClosedAt)}`}
      />
    ) : null}
    {request.requesterClosedAt ? (
      <PanelField label="Closed by requester" value={when(request.requesterClosedAt)} />
    ) : null}
  </>
);

export default RxLinkRequestPanel;
