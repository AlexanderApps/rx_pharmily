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
import type { DonationCardData, DonationStatus } from "@/features/donations/types/donation.types";
import type { DonationListTableProps } from "@/features/donations/components/donation-list-table.types";

// Same label / icon / tone per status as DonationListCard's private
// STATUS_META. Kept in sync by hand because the card does not export its map.
const STATUS_META: Record<
  DonationStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  opened: { label: "Open", icon: "eye-outline", tone: "success" },
  hidden: { label: "Hidden", icon: "eye-off-outline", tone: "warning" },
  closed: { label: "Closed", icon: "lock-outline", tone: "error" },
};

type Comparator = (a: DonationCardData, b: DonationCardData) => number;
const COMPARATORS: Record<string, Comparator> = {
  code: (a, b) => a.code.localeCompare(b.code),
  facility: (a, b) => a.facilityName.localeCompare(b.facilityName),
  items: (a, b) => a.itemCount - b.itemCount,
  responses: (a, b) => a.responseCount - b.responseCount,
  status: (a, b) =>
    (STATUS_META[a.status]?.label ?? a.status).localeCompare(STATUS_META[b.status]?.label ?? b.status),
  created: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

const DonationListTable: React.FC<DonationListTableProps> = ({
  donations,
  onRowPress,
  loading = false,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  // null = the order the rows arrive in (identical to the card list).
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return donations;
    const compare = COMPARATORS[sort.key];
    if (!compare) return donations;
    const direction = sort.direction === "asc" ? 1 : -1;
    // Array.prototype.sort is stable, so ties keep the original order.
    return [...donations].sort((a, b) => compare(a, b) * direction);
  }, [donations, sort]);

  const columns = useMemo<DataTableColumn<DonationCardData>[]>(
    () => [
      {
        key: "code",
        label: "Code",
        width: 104,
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
              {r.location}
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
        render: (r) => r.itemCount,
      },
      {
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
        // The card's footer shows timeago(createdAt); the absolute date is
        // added underneath so the age is never relative-only.
        key: "created",
        label: "Created",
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
      accessibilityLabel="My Donations"
      columns={columns}
      rows={sortedRows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      loading={loading}
      emptyState={<EmptyState icon="hand-heart-outline" message={emptyMessage} />}
    />
  );
};

export default DonationListTable;
