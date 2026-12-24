import React from "react";
import { format as timeAgo } from "timeago.js";
import PanelField from "@/shared/components/panel-field";
import { formatShortDate } from "@/shared/utils/format-date";
import { getMediscopeEffectiveDeadline } from "@/shared/utils/deadline";
import { useAppSettingsStore } from "@/features/app-settings/hooks/use-app-settings";
import type { MediscopeCardData } from "@/features/mediscope/types/mediscope.types";

/** Body of the My MediScope side panel. Heading, status and the Open button
 *  belong to the screen, so this is just the fields. */
const MediscopeDetailPanel: React.FC<{ request: MediscopeCardData }> = ({ request }) => {
  const defaultDeadlineDays = useAppSettingsStore((state) => state.mediscopeDefaultDeadlineDays);
  // Same effective deadline the card and table show.
  const deadline = getMediscopeEffectiveDeadline(request.submissionDeadline, request.createdAt, defaultDeadlineDays);
  return (
    <>
      <PanelField label="Product" value={request.product} />
      <PanelField label="Facility" value={request.facilityName} />
      <PanelField label="Location" value={request.facilityLocation || "—"} />
      <PanelField
        label="Responses"
        value={request.responseCount > 0 ? request.responseCount : "No responses yet"}
      />
      <PanelField
        label="Deadline"
        value={deadline ? `${timeAgo(deadline)} · ${formatShortDate(deadline)}` : "—"}
      />
      <PanelField
        label="Created"
        value={`${timeAgo(request.createdAt)} · ${formatShortDate(request.createdAt)}`}
      />
    </>
  );
};

export default MediscopeDetailPanel;
