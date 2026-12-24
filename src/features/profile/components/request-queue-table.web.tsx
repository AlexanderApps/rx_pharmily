import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { format as timeAgo } from "timeago.js";
import { useTheme } from "@/shared/hooks/use-theme";
import { Typography } from "@/shared/constants/typography";
import DataTable from "@/shared/components/data-table";
import type { DataTableColumn, DataTableSort } from "@/shared/components/data-table";
import Badge from "@/shared/components/badge";
import EmptyState from "@/shared/components/empty-state";
import { formatShortDate, toTime } from "@/shared/utils/format-date";
import { KYC_STATUS_META } from "@/features/profile/components/kyc-status-meta";
import { REQUEST_STATUS_META } from "@/features/profile/components/request-status-meta";
import type {
  RequestQueueRow,
  RequestQueueTableProps,
} from "@/features/profile/components/request-queue-table.types";

type Comparator = (a: RequestQueueRow, b: RequestQueueRow) => number;
const COMPARATORS: Record<string, Comparator> = {
  title: (a, b) => a.title.localeCompare(b.title),
  kyc: (a, b) => (a.requesterKyc ?? "").localeCompare(b.requesterKyc ?? ""),
  status: (a, b) => a.status.localeCompare(b.status),
  requested: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

/** One table for all five Facility & Org request kinds. */
const RequestQueueTable: React.FC<RequestQueueTableProps> = ({
  rows,
  titleLabel,
  onRowPress,
  selectedId = null,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const compare = COMPARATORS[sort.key];
    if (!compare) return rows;
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => compare(a, b) * direction);
  }, [rows, sort]);

  const hasKyc = rows.some((r) => r.requesterKyc);

  const columns = useMemo<DataTableColumn<RequestQueueRow>[]>(
    () => [
      {
        key: "title",
        label: titleLabel,
        flex: 1,
        minWidth: 220,
        sortable: true,
        render: (r) => (
          <View style={{ minWidth: 0, maxWidth: "100%" }}>
            <Text numberOfLines={1} style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}>
              {r.title}
            </Text>
            <Text numberOfLines={1} style={{ ...Typography.caption, color: colors.textSecondary }}>
              {r.subtitle}
            </Text>
          </View>
        ),
      },
      ...(hasKyc
        ? [
            {
              key: "kyc",
              label: "Requester KYC",
              width: 168,
              sortable: true,
              render: (r: RequestQueueRow) => {
                if (!r.requesterKyc) return "\u2014";
                const meta = KYC_STATUS_META[r.requesterKyc];
                return <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" />;
              },
            } as DataTableColumn<RequestQueueRow>,
          ]
        : []),
      {
        key: "status",
        label: "Status",
        width: 132,
        sortable: true,
        render: (r) => {
          const meta = REQUEST_STATUS_META[r.status];
          return <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" />;
        },
      },
      {
        key: "requested",
        label: "Requested",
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
    [colors.text, colors.textSecondary, titleLabel, hasKyc],
  );

  return (
    <DataTable
      accessibilityLabel="Facility and organization requests"
      columns={columns}
      rows={sorted}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      selectedKey={selectedId}
      emptyState={<EmptyState icon="check-circle-outline" message={emptyMessage} />}
    />
  );
};

export default RequestQueueTable;
