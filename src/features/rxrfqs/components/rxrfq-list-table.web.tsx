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
import type { RxRfqCardData, RxRfqStatusType } from "@/features/rxrfqs/types/rxrfqs.types";
import type { RxRfqListTableProps } from "@/features/rxrfqs/components/rxrfq-list-table.types";

// Same label / icon / tone per status as RxRfqCard's private STATUS_META
// (the badge the My RxRFQs card shows today). Badge's tones are the same
// success / warning / error / info set the card resolves from the theme.
// Kept in sync by hand because the card does not export its map.
const STATUS_META: Record<
  RxRfqStatusType,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  draft: { label: "Draft", icon: "file-outline", tone: "info" },
  published: { label: "Published", icon: "eye-outline", tone: "success" },
  closed: { label: "Closed", icon: "lock-outline", tone: "warning" },
  awarded: { label: "Awarded", icon: "trophy-outline", tone: "success" },
  cancelled: { label: "Cancelled", icon: "cancel", tone: "error" },
  expired: { label: "Expired", icon: "clock-alert-outline", tone: "error" },
};

// Same "Mon D" formatting and fallback as RxRfqCard's private formatDate.
const formatDate = formatShortDate;

type Comparator = (a: RxRfqCardData, b: RxRfqCardData) => number;
const COMPARATORS: Record<string, Comparator> = {
  code: (a, b) => a.code.localeCompare(b.code),
  facility: (a, b) => a.facilityName.localeCompare(b.facilityName),
  items: (a, b) => a.productCount - b.productCount,
  deadline: (a, b) => toTime(a.submissionDeadline) - toTime(b.submissionDeadline),
  responses: (a, b) => a.responseCount - b.responseCount,
  status: (a, b) =>
    (STATUS_META[a.status]?.label ?? a.status).localeCompare(STATUS_META[b.status]?.label ?? b.status),
  published: (a, b) => toTime(a.publishedAt) - toTime(b.publishedAt),
};

const RxRfqListTable: React.FC<RxRfqListTableProps> = ({
  rfqs,
  onRowPress,
  isCreatorView = false,
  loading = false,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  // null = the order the rows arrive in (identical to the card list).
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return rfqs;
    const compare = COMPARATORS[sort.key];
    if (!compare) return rfqs;
    const direction = sort.direction === "asc" ? 1 : -1;
    // Array.prototype.sort is stable, so ties keep the original order.
    return [...rfqs].sort((a, b) => compare(a, b) * direction);
  }, [rfqs, sort]);

  const columns = useMemo<DataTableColumn<RxRfqCardData>[]>(() => {
    const cols: DataTableColumn<RxRfqCardData>[] = [
      {
        key: "code",
        label: "Code",
        width: 164,
        sortable: true,
        render: (r) => r.code,
      },
      {
        key: "facility",
        label: "Facility",
        flex: 1,
        minWidth: 160,
        sortable: true,
        render: (r) => (
          <View style={{ minWidth: 0, maxWidth: "100%" }}>
            <Text
              numberOfLines={1}
              style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}
            >
              {r.facilityName}
            </Text>
            <Text numberOfLines={1} style={{ ...Typography.caption, color: colors.textSecondary }}>
              {r.facilityLocation}
            </Text>
          </View>
        ),
      },
      {
        key: "items",
        label: "Items",
        width: 72,
        align: "right",
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => r.productCount,
      },
      {
        key: "deadline",
        label: "Deadline",
        width: 128,
        sortable: true,
        render: (r) => (
          <View>
            <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text }}>
              {timeAgo(r.submissionDeadline)}
            </Text>
            <Text
              numberOfLines={1}
              style={{ ...Typography.caption, color: colors.textSecondary, fontVariant: ["tabular-nums"] }}
            >
              {formatDate(r.submissionDeadline)}
            </Text>
          </View>
        ),
      },
    ];

    if (isCreatorView) {
      cols.push({
        key: "responses",
        label: "Responses",
        width: 96,
        align: "right",
        sortable: true,
        // Same condition as the card: the count only shows when > 0.
        render: (r) =>
          r.responseCount > 0 ? (
            r.responseCount
          ) : (
            <Text aria-label="No responses" style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
              {"—"}
            </Text>
          ),
      });
    }

    cols.push(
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
        // The card's footer shows timeago(publishedAt) in the creator view.
        key: "published",
        label: "Published",
        width: 120,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => (
          <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
            {timeAgo(r.publishedAt)}
          </Text>
        ),
      },
    );
    return cols;
  }, [colors.text, colors.textSecondary, isCreatorView]);

  return (
    <DataTable
      accessibilityLabel="My RxRFQs"
      columns={columns}
      rows={sortedRows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      loading={loading}
      emptyState={<EmptyState icon="file-document-outline" message={emptyMessage} />}
    />
  );
};

export default RxRfqListTable;
