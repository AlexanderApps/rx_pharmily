import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { format as timeAgo } from "timeago.js";
import { useTheme } from "@/shared/hooks/use-theme";
import { Typography } from "@/shared/constants/typography";
import DataTable from "@/shared/components/data-table";
import type { DataTableColumn, DataTableSort } from "@/shared/components/data-table";
import Badge, { type BadgeTone } from "@/shared/components/badge";
import IconButton from "@/shared/components/icon-button";
import EmptyState from "@/shared/components/empty-state";
import { formatShortDate, toTime } from "@/shared/utils/format-date";
import { formatAmount } from "@/shared/utils/format";
import type { Ad, AdStatus } from "@/features/ads/types/ads.types";
import type { AdListTableProps } from "@/features/ads/components/ad-list-table.types";

// Same label / icon per status as AdStatusPill's private STATUS_META, with
// the pill's colour choice expressed as a Badge tone. Kept in sync by hand
// because the pill does not export its map.
const STATUS_META: Record<
  AdStatus,
  { label: string; icon: React.ComponentProps<typeof Badge>["icon"]; tone: BadgeTone }
> = {
  pending: { label: "Pending Review", icon: "clock-outline", tone: "warning" },
  approved: { label: "Live", icon: "check-circle-outline", tone: "success" },
  rejected: { label: "Rejected", icon: "close-circle-outline", tone: "error" },
  suspended: { label: "Suspended", icon: "pause-circle-outline", tone: "error" },
  banned: { label: "Banned", icon: "cancel", tone: "error" },
  inactive: { label: "Paused", icon: "pause-circle-outline", tone: "neutral" },
  closed: { label: "Closed", icon: "archive-outline", tone: "neutral" },
};

const categoryLabel = (category: string) =>
  category.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

type Comparator = (a: Ad, b: Ad) => number;
const COMPARATORS: Record<string, Comparator> = {
  title: (a, b) => a.title.localeCompare(b.title),
  status: (a, b) =>
    (STATUS_META[a.status]?.label ?? a.status).localeCompare(STATUS_META[b.status]?.label ?? b.status),
  reactions: (a, b) => a.likeCount - b.likeCount,
  comments: (a, b) => a.commentCount - b.commentCount,
  plan: (a, b) => a.plan.name.localeCompare(b.plan.name),
  created: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

const AdListTable: React.FC<AdListTableProps> = ({
  ads,
  onRowPress,
  onEdit,
  onDelete,
  loading = false,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  // null = the order the rows arrive in (identical to the card list).
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return ads;
    const compare = COMPARATORS[sort.key];
    if (!compare) return ads;
    const direction = sort.direction === "asc" ? 1 : -1;
    // Array.prototype.sort is stable, so ties keep the original order.
    return [...ads].sort((a, b) => compare(a, b) * direction);
  }, [ads, sort]);

  const columns = useMemo<DataTableColumn<Ad>[]>(
    () => [
      {
        key: "title",
        label: "Ad",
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
            {/* The review reason replaces the category when there is one, as
                the card shows it in the error colour. */}
            <Text
              numberOfLines={1}
              style={{
                ...Typography.caption,
                color: r.statusReason ? colors.error : colors.textSecondary,
              }}
            >
              {r.statusReason ? r.statusReason : categoryLabel(String(r.category))}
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
          return meta ? (
            <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" />
          ) : (
            <Badge label={String(r.status)} size="sm" />
          );
        },
      },
      {
        key: "reactions",
        label: "Reactions",
        width: 112,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <MaterialCommunityIcons name="thumb-up-outline" size={13} color={colors.textSecondary} />
              <Text style={{ ...Typography["body-sm"], color: colors.text, fontVariant: ["tabular-nums"] }}>
                {r.likeCount}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <MaterialCommunityIcons name="thumb-down-outline" size={13} color={colors.textSecondary} />
              <Text style={{ ...Typography["body-sm"], color: colors.text, fontVariant: ["tabular-nums"] }}>
                {r.dislikeCount}
              </Text>
            </View>
          </View>
        ),
      },
      {
        key: "comments",
        label: "Comments",
        width: 96,
        align: "right",
        sortable: true,
        render: (r) =>
          r.commentCount > 0 ? (
            r.commentCount
          ) : (
            <Text aria-label="No comments" style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
              {"—"}
            </Text>
          ),
      },
      {
        key: "plan",
        label: "Plan",
        width: 140,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => (
          <View style={{ minWidth: 0, maxWidth: "100%" }}>
            <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text }}>
              {r.plan.name}
            </Text>
            <Text numberOfLines={1} style={{ ...Typography.caption, color: colors.textSecondary }}>
              {r.payment.currency} {formatAmount(r.payment.amountDue)} · {r.payment.status}
            </Text>
          </View>
        ),
      },
      {
        // Relative age with the absolute date underneath, as in the other tables.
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
      {
        // The card's footer actions: Edit only while pending or rejected,
        // Delete always.
        key: "actions",
        label: "Actions",
        width: 96,
        align: "right",
        render: (r) => (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            {(r.status === "pending" || r.status === "rejected") && (
              <IconButton
                icon="pencil-outline"
                accessibilityLabel={`Edit ${r.title}`}
                size={32}
                iconSize={18}
                onPress={() => onEdit(r)}
              />
            )}
            <IconButton
              icon="trash-can-outline"
              accessibilityLabel={`Delete ${r.title}`}
              tone="danger"
              size={32}
              iconSize={18}
              onPress={() => onDelete(r)}
            />
          </View>
        ),
      },
    ],
    [colors.text, colors.textSecondary, colors.error, onEdit, onDelete],
  );

  return (
    <DataTable
      accessibilityLabel="My Ads"
      columns={columns}
      rows={sortedRows}
      rowKey={(r) => r.id}
      onRowPress={(r) => onRowPress(r.id)}
      sort={sort}
      onSortChange={setSort}
      loading={loading}
      emptyState={<EmptyState icon="bullhorn-outline" message={emptyMessage} />}
    />
  );
};

export default AdListTable;
