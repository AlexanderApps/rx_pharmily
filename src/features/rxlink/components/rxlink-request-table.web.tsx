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
import type { RxLinkRequest } from "@/features/rxlink/types/rxlink.types";
import { STATUS_META } from "@/features/rxlink/components/rxlink-status-meta";
import type { RxLinkRequestTableProps } from "@/features/rxlink/components/rxlink-request-table.types";

type Comparator = (a: RxLinkRequest, b: RxLinkRequest) => number;
const COMPARATORS: Record<string, Comparator> = {
  code: (a, b) => a.code.localeCompare(b.code),
  requester: (a, b) => a.createdByName.localeCompare(b.createdByName),
  status: (a, b) => STATUS_META[a.status].label.localeCompare(STATUS_META[b.status].label),
  requested: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
  responder: (a, b) => (a.respondedByName ?? "").localeCompare(b.respondedByName ?? ""),
};

/** Admin queue table. Shows request metadata only: the requester's comment and
 *  the prescription / medication images stay on the request detail screen. */
const RxLinkRequestTable: React.FC<RxLinkRequestTableProps> = ({
  requests,
  onRowPress,
  selectedId = null,
  loading = false,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  // null = the queue's own order (open first, oldest first).
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return requests;
    const compare = COMPARATORS[sort.key];
    if (!compare) return requests;
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...requests].sort((a, b) => compare(a, b) * direction);
  }, [requests, sort]);

  const dash = (
    <Text aria-label="None" style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
      {"\u2014"}
    </Text>
  );

  const columns = useMemo<DataTableColumn<RxLinkRequest>[]>(
    () => [
      { key: "code", label: "Code", width: 148, sortable: true, render: (r) => r.code },
      {
        key: "requester",
        label: "Requester",
        flex: 1,
        minWidth: 160,
        sortable: true,
        render: (r) => (
          <Text numberOfLines={1} style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}>
            {r.createdByName}
          </Text>
        ),
      },
      {
        key: "status",
        label: "Status",
        width: 168,
        sortable: true,
        render: (r) => {
          const meta = STATUS_META[r.status];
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
      {
        key: "responder",
        label: "Handled by",
        width: 160,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) =>
          r.respondedByName || r.acknowledgedByName ? (
            <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text }}>
              {r.respondedByName ?? r.acknowledgedByName}
            </Text>
          ) : (
            dash
          ),
      },
    ],
    [colors.text, colors.textSecondary],
  );

  return (
    <DataTable
      accessibilityLabel="RxLink requests"
      columns={columns}
      rows={sortedRows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      selectedKey={selectedId}
      loading={loading}
      emptyState={<EmptyState icon="pill" message={emptyMessage} />}
    />
  );
};

export default RxLinkRequestTable;
