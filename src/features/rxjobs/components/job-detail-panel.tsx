import React from "react";
import { format as timeAgo } from "timeago.js";
import PanelField from "@/shared/components/panel-field";
import { formatShortDate } from "@/shared/utils/format-date";
import type { Job } from "@/features/rxjobs/types/rxjobs.types";

/** Body of the My Jobs side panel. Heading, status and the Open button
 *  belong to the screen, so this is just the fields. */
const JobDetailPanel: React.FC<{ job: Job }> = ({ job }) => (
  <>
    <PanelField label="Company" value={job.companyName || "—"} />
    <PanelField label="Location" value={job.location || "—"} />
    <PanelField label="Type" value={job.jobType} />
    <PanelField label="Urgency" value={job.urgency} />
    <PanelField label="Salary" value={job.salaryRange || "—"} />
    <PanelField
      label="Applicants"
      value={job.applicantsCount > 0 ? job.applicantsCount : "No applicants yet"}
    />
    <PanelField
      label="Application deadline"
      value={job.applicationDeadline ? formatShortDate(job.applicationDeadline) : "—"}
    />
    <PanelField label="Posted" value={`${timeAgo(job.createdAt)} · ${formatShortDate(job.createdAt)}`} />
  </>
);

export default JobDetailPanel;
