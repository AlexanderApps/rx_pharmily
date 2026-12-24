import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { format as timeAgo } from "timeago.js";
import { useTheme } from "@/shared/hooks/use-theme";
import { Typography } from "@/shared/constants/typography";
import DataTable from "@/shared/components/data-table";
import type { DataTableColumn, DataTableSort } from "@/shared/components/data-table";
import Badge, { type BadgeTone } from "@/shared/components/badge";
import EmptyState from "@/shared/components/empty-state";
import { formatShortDate, toTime } from "@/shared/utils/format-date";
import type { Job, JobStatus } from "@/features/rxjobs/types/rxjobs.types";
import type { JobListTableProps } from "@/features/rxjobs/components/job-list-table.types";

const STATUS_META: Record<
  JobStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  open: { label: "Open", icon: "eye-outline", tone: "success" },
  // "closed" is a normal ending (e.g. position filled); "cancelled" means
  // the poster withdrew it, so only the latter reads as an error.
  closed: { label: "Closed", icon: "lock-outline", tone: "neutral" },
  cancelled: { label: "Cancelled", icon: "close-circle-outline", tone: "error" },
};

// A job without a deadline sorts before any dated one.
const deadlineTime = (job: Job) => (job.applicationDeadline ? toTime(job.applicationDeadline) : 0);

type Comparator = (a: Job, b: Job) => number;
const COMPARATORS: Record<string, Comparator> = {
  title: (a, b) => a.title.localeCompare(b.title),
  type: (a, b) => a.jobType.localeCompare(b.jobType),
  applicants: (a, b) => a.applicantsCount - b.applicantsCount,
  deadline: (a, b) => deadlineTime(a) - deadlineTime(b),
  status: (a, b) =>
    (STATUS_META[a.status]?.label ?? a.status).localeCompare(STATUS_META[b.status]?.label ?? b.status),
  posted: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

const JobListTable: React.FC<JobListTableProps> = ({
  jobs,
  onRowPress,
  loading = false,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  // null = the order the rows arrive in (identical to the card list).
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return jobs;
    const compare = COMPARATORS[sort.key];
    if (!compare) return jobs;
    const direction = sort.direction === "asc" ? 1 : -1;
    // Array.prototype.sort is stable, so ties keep the original order.
    return [...jobs].sort((a, b) => compare(a, b) * direction);
  }, [jobs, sort]);

  const columns = useMemo<DataTableColumn<Job>[]>(
    () => [
      {
        key: "title",
        label: "Job",
        flex: 1,
        minWidth: 200,
        sortable: true,
        render: (r) => (
          <View style={{ minWidth: 0, maxWidth: "100%" }}>
            <Text
              numberOfLines={1}
              style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}
            >
              {r.title}
            </Text>
            <Text numberOfLines={1} style={{ ...Typography.caption, color: colors.textSecondary }}>
              {[r.companyName, r.location].filter(Boolean).join(" · ")}
            </Text>
          </View>
        ),
      },
      {
        key: "type",
        label: "Type",
        width: 150,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => r.jobType,
      },
      {
        key: "applicants",
        label: "Applicants",
        width: 96,
        align: "right",
        sortable: true,
        render: (r) =>
          r.applicantsCount > 0 ? (
            r.applicantsCount
          ) : (
            <Text aria-label="No applicants" style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
              {"—"}
            </Text>
          ),
      },
      {
        key: "deadline",
        label: "Deadline",
        width: 128,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) =>
          r.applicationDeadline ? (
            formatShortDate(r.applicationDeadline)
          ) : (
            <Text aria-label="No deadline" style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
              {"—"}
            </Text>
          ),
      },
      {
        key: "status",
        label: "Status",
        width: 120,
        sortable: true,
        render: (r) => {
          const meta = STATUS_META[r.status];
          return meta ? (
            <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" />
          ) : (
            <Badge label={String(r.status)} size="sm" />
          );
        },
      },
      {
        // Relative age with the absolute date underneath, as in the other tables.
        key: "posted",
        label: "Posted",
        width: 128,
        sortable: true,
        render: (r) => (
          <View>
            <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text }}>
              {timeAgo(r.createdAt)}
            </Text>
            <Text
              numberOfLines={1}
              style={{ ...Typography.caption, color: colors.textSecondary, fontVariant: ["tabular-nums"] }}
            >
              {formatShortDate(r.createdAt)}
            </Text>
          </View>
        ),
      },
    ],
    [colors.text, colors.textSecondary],
  );

  return (
    <DataTable
      accessibilityLabel="My Jobs"
      columns={columns}
      rows={sortedRows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      loading={loading}
      emptyState={<EmptyState icon="briefcase-outline" message={emptyMessage} />}
    />
  );
};

export default JobListTable;
