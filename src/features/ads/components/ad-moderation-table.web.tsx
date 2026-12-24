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
import { formatAmount } from "@/shared/utils/format";
import type { Ad } from "@/features/ads/types/ads.types";
import { STATUS_META, categoryLabel } from "@/features/ads/components/ad-status-meta";
import type { AdModerationTableProps } from "@/features/ads/components/ad-moderation-table.types";

type Comparator = (a: Ad, b: Ad) => number;
const COMPARATORS: Record<string, Comparator> = {
  ad: (a, b) => a.title.localeCompare(b.title),
  status: (a, b) => STATUS_META[a.status].label.localeCompare(STATUS_META[b.status].label),
  payment: (a, b) => a.payment.amountDue - b.payment.amountDue,
  plan: (a, b) => a.plan.name.localeCompare(b.plan.name),
  created: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

const PAYMENT_TONE = { paid: "success", pending: "warning", cancelled: "neutral" } as const;

/** Admin ad moderation queue. Shows ad metadata and payment state; the full
 *  ad copy and media open from the side panel / ad details. */
const AdModerationTable: React.FC<AdModerationTableProps> = ({
  ads,
  onRowPress,
  selectedId = null,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  // null = newest first, the order the screen passes in.
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const rows = useMemo(() => {
    if (!sort) return ads;
    const compare = COMPARATORS[sort.key];
    if (!compare) return ads;
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...ads].sort((a, b) => compare(a, b) * direction);
  }, [ads, sort]);

  const columns = useMemo<DataTableColumn<Ad>[]>(
    () => [
      {
        key: "ad",
        label: "Ad",
        flex: 1,
        minWidth: 220,
        sortable: true,
        render: (r) => (
          <View style={{ minWidth: 0, maxWidth: "100%" }}>
            <Text numberOfLines={1} style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}>
              {r.title}
            </Text>
            <Text numberOfLines={1} style={{ ...Typography.caption, color: colors.textSecondary }}>
              {r.advertiser.name} {"\u00b7"} {categoryLabel(String(r.category))}
            </Text>
          </View>
        ),
      },
      {
        key: "status",
        label: "Status",
        width: 148,
        sortable: true,
        render: (r) => {
          const meta = STATUS_META[r.status];
          return <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" />;
        },
      },
      {
        key: "payment",
        label: "Payment",
        width: 176,
        align: "right",
        sortable: true,
        render: (r) => (
          <View style={{ alignItems: "flex-end", gap: 2 }}>
            <Text
              numberOfLines={1}
              style={{ ...Typography["body-sm"], color: colors.text, fontVariant: ["tabular-nums"] }}
            >
              {r.payment.currency} {formatAmount(r.payment.amountDue)}
            </Text>
            <Badge
              label={r.payment.status === "paid" ? "Paid" : r.payment.status === "pending" ? "Unpaid" : "Cancelled"}
              tone={PAYMENT_TONE[r.payment.status]}
              size="sm"
            />
          </View>
        ),
      },
      { key: "plan", label: "Plan", width: 140, sortable: true, hiddenBelow: "wide", render: (r) => r.plan.name },
      {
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
      accessibilityLabel="Ad moderation queue"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      selectedKey={selectedId}
      emptyState={<EmptyState icon="clipboard-check-outline" message={emptyMessage} />}
    />
  );
};

export default AdModerationTable;
