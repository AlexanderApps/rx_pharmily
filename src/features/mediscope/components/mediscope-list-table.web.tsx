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
import { getMediscopeEffectiveDeadline } from "@/shared/utils/deadline";
import { useAppSettingsStore } from "@/features/app-settings/hooks/use-app-settings";
import type { MediscopeCardData, MediscopeStatus } from "@/features/mediscope/types/mediscope.types";
import type { MediscopeListTableProps } from "@/features/mediscope/components/mediscope-list-table.types";

// Same label / icon / tone per status as MediscopeListCard's private
// STATUS_META. Kept in sync by hand because the card does not export its map.
const STATUS_META: Record<
  MediscopeStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  draft: { label: "Draft", icon: "file-outline", tone: "info" },
  published: { label: "Published", icon: "eye-outline", tone: "success" },
  fulfilled: { label: "Fulfilled", icon: "trophy-outline", tone: "success" },
  closed: { label: "Closed", icon: "lock-outline", tone: "warning" },
  cancelled: { label: "Cancelled", icon: "cancel", tone: "error" },
  expired: { label: "Expired", icon: "clock-alert-outline", tone: "error" },
};

const MediscopeListTable: React.FC<MediscopeListTableProps> = ({
  requests,
  onRowPress,
  isCreatorView = false,
  loading = false,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  const defaultDeadlineDays = useAppSettingsStore((state) => state.mediscopeDefaultDeadlineDays);
  // null = the order the rows arrive in (identical to the card list).
  const [sort, setSort] = useState<DataTableSort | null>(null);

  // Same effective deadline the card shows (explicit deadline, or createdAt +
  // the app-settings window).
  const deadlineOf = React.useCallback(
    (r: MediscopeCardData) =>
      getMediscopeEffectiveDeadline(r.submissionDeadline, r.createdAt, defaultDeadlineDays),
    [defaultDeadlineDays],
  );

  const sortedRows = useMemo(() => {
    if (!sort) return requests;
    const comparators: Record<string, (a: MediscopeCardData, b: MediscopeCardData) => number> = {
      code: (a, b) => a.code.localeCompare(b.code),
      product: (a, b) => a.product.localeCompare(b.product),
      deadline: (a, b) => toTime(deadlineOf(a)) - toTime(deadlineOf(b)),
      responses: (a, b) => a.responseCount - b.responseCount,
      status: (a, b) =>
        (STATUS_META[a.status]?.label ?? a.status).localeCompare(STATUS_META[b.status]?.label ?? b.status),
      created: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
    };
    const compare = comparators[sort.key];
    if (!compare) return requests;
    const direction = sort.direction === "asc" ? 1 : -1;
    // Array.prototype.sort is stable, so ties keep the original order.
    return [...requests].sort((a, b) => compare(a, b) * direction);
  }, [requests, sort, deadlineOf]);

  const columns = useMemo<DataTableColumn<MediscopeCardData>[]>(() => {
    const cols: DataTableColumn<MediscopeCardData>[] = [
      {
        key: "code",
        label: "Code",
        width: 104,
        sortable: true,
        render: (r) => r.code,
      },
      {
        key: "product",
        label: "Product",
        flex: 1,
        minWidth: 180,
        sortable: true,
        render: (r) => (
          <View style={{ minWidth: 0, maxWidth: "100%" }}>
            <Text
              numberOfLines={1}
              style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}
            >
              {r.product}
            </Text>
            <Text numberOfLines={1} style={{ ...Typography.caption, color: colors.textSecondary }}>
              {r.facilityName} · {r.facilityLocation}
            </Text>
          </View>
        ),
      },
      {
        key: "deadline",
        label: "Deadline",
        width: 128,
        sortable: true,
        render: (r) => {
          const deadline = deadlineOf(r);
          return (
            <View>
              <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text }}>
                {timeAgo(deadline)}
              </Text>
              <Text
                numberOfLines={1}
                style={{ ...Typography.caption, color: colors.textSecondary, fontVariant: ["tabular-nums"] }}
              >
                {formatShortDate(deadline)}
              </Text>
            </View>
          );
        },
      },
    ];

    if (isCreatorView) {
      cols.push({
        key: "responses",
        label: "Responses",
        width: 96,
        align: "right",
        sortable: true,
        // The card shows the count (including 0) in the creator view.
        render: (r) => r.responseCount,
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
        // The card's footer shows timeago(createdAt).
        key: "created",
        label: "Created",
        width: 120,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => (
          <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
            {timeAgo(r.createdAt)}
          </Text>
        ),
      },
    );
    return cols;
  }, [colors.text, colors.textSecondary, isCreatorView, deadlineOf]);

  return (
    <DataTable
      accessibilityLabel="My MediScope"
      columns={columns}
      rows={sortedRows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      loading={loading}
      emptyState={<EmptyState icon="file-search-outline" message={emptyMessage} />}
    />
  );
};

export default MediscopeListTable;
