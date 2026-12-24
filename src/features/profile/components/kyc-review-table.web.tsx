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
import {
  kycEntryKey,
  type KycReviewEntry,
  type KycReviewTableProps,
} from "@/features/profile/components/kyc-review-table.types";

type Comparator = (a: KycReviewEntry, b: KycReviewEntry) => number;
const COMPARATORS: Record<string, Comparator> = {
  name: (a, b) => a.label.localeCompare(b.label),
  type: (a, b) => a.sub.localeCompare(b.sub),
  profession: (a, b) => (a.profession ?? "").localeCompare(b.profession ?? ""),
  documents: (a, b) => a.kyc.documents.length - b.kyc.documents.length,
  status: (a, b) => KYC_STATUS_META[a.kyc.status].label.localeCompare(KYC_STATUS_META[b.kyc.status].label),
  submitted: (a, b) =>
    (a.kyc.submittedAt ? toTime(a.kyc.submittedAt) : 0) - (b.kyc.submittedAt ? toTime(b.kyc.submittedAt) : 0),
};

/** Admin KYC queue. Lists who and what was submitted; document contents are
 *  never rendered here, they open on request from the side panel. */
const KycReviewTable: React.FC<KycReviewTableProps> = ({
  entries,
  onRowPress,
  selectedKey = null,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  const [sort, setSort] = useState<DataTableSort | null>(null);

  const rows = useMemo(() => {
    if (!sort) return entries;
    const compare = COMPARATORS[sort.key];
    if (!compare) return entries;
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...entries].sort((a, b) => compare(a, b) * direction);
  }, [entries, sort]);

  const dash = (
    <Text aria-label="None" style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
      {"\u2014"}
    </Text>
  );

  const columns = useMemo<DataTableColumn<KycReviewEntry>[]>(
    () => [
      {
        key: "name",
        label: "Name",
        flex: 1,
        minWidth: 180,
        sortable: true,
        render: (r) => (
          <Text numberOfLines={1} style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.text }}>
            {r.label}
          </Text>
        ),
      },
      { key: "type", label: "Type", width: 120, sortable: true, render: (r) => r.sub },
      {
        key: "profession",
        label: "Profession",
        width: 140,
        sortable: true,
        hiddenBelow: "wide",
        render: (r) => r.profession ?? dash,
      },
      {
        key: "documents",
        label: "Documents",
        width: 104,
        align: "right",
        sortable: true,
        render: (r) => (r.kyc.documents.length > 0 ? r.kyc.documents.length : dash),
      },
      {
        key: "status",
        label: "Status",
        width: 164,
        sortable: true,
        render: (r) => {
          const meta = KYC_STATUS_META[r.kyc.status];
          return <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" />;
        },
      },
      {
        key: "submitted",
        label: "Submitted",
        width: 128,
        sortable: true,
        render: (r) =>
          r.kyc.submittedAt ? (
            <View>
              <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text }}>
                {timeAgo(r.kyc.submittedAt)}
              </Text>
              <Text
                numberOfLines={1}
                style={{ ...Typography.caption, color: colors.textSecondary, fontVariant: ["tabular-nums"] }}
              >
                {formatShortDate(r.kyc.submittedAt)}
              </Text>
            </View>
          ) : (
            dash
          ),
      },
    ],
    [colors.text, colors.textSecondary],
  );

  return (
    <DataTable
      accessibilityLabel="KYC review queue"
      columns={columns}
      rows={rows}
      rowKey={kycEntryKey}
      onRowPress={(r) => onRowPress(kycEntryKey(r))}
      sort={sort}
      onSortChange={setSort}
      selectedKey={selectedKey}
      emptyState={<EmptyState icon="shield-check-outline" message={emptyMessage} />}
    />
  );
};

export default KycReviewTable;
