import React, { useEffect, useMemo, useState } from "react";
import { Pressable, SectionList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import Badge, { type BadgeTone } from "@/shared/components/badge";
import DetailSkeleton from "@/shared/components/detail-skeleton";
import EmptyState from "@/shared/components/empty-state";
import ScreenHeader from "@/shared/components/screen-header";
import StatusFilterTabs from "@/shared/components/status-filter-tabs";
import { useDesktopWeb } from "@/shared/hooks/use-breakpoint";
import { useTheme } from "@/shared/hooks/use-theme";
import { formatShortDate, toTime } from "@/shared/utils/format-date";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export interface HistoryEntry {
  id: string;
  /** Which filter tab the entry belongs to; matches a `kinds` key. */
  kind: string;
  icon: IconName;
  title: string;
  subtitle: string;
  date: Date;
  status: { label: string; icon?: IconName; tone: BadgeTone };
  /** Right-aligned extra, e.g. a quote total. */
  value?: string;
  /** Omit when the record it points at can no longer be opened. */
  onPress?: () => void;
}

interface HistoryScreenProps {
  title: string;
  subtitle: string;
  kinds: { key: string; label: string }[];
  entries: HistoryEntry[];
  /** Loads the signed-in user's own records that are not fetched at startup. */
  load: () => Promise<void>;
  /** True while the startup data this list also depends on is loading. */
  isLoading?: boolean;
  emptyIcon: IconName;
  emptyMessage: string;
}

/**
 * One feature's past activity: both sides of it (what you posted and what you
 * responded to), newest first and grouped by month. Each screen in
 * app/history only maps its own store data to HistoryEntry.
 */
const HistoryScreen: React.FC<HistoryScreenProps> = ({
  title,
  subtitle,
  kinds,
  entries,
  load,
  isLoading = false,
  emptyIcon,
  emptyMessage,
}) => {
  const { colors } = useTheme();
  const desktopWeb = useDesktopWeb();
  const userId = useAuthStore((state) => state.user?.id);
  const [isFetching, setIsFetching] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    // On a direct page load the session arrives after the first render.
    if (!userId) return;
    let active = true;
    load()
      .catch((error) => console.warn("[history] load failed:", error?.message))
      .finally(() => {
        if (active) setIsFetching(false);
      });
    return () => {
      active = false;
    };
  }, [userId, load]);

  const sections = useMemo(() => {
    const visible = entries
      .filter((entry) => filter === "all" || entry.kind === filter)
      .sort((a, b) => toTime(b.date) - toTime(a.date));
    const months: { title: string; data: HistoryEntry[] }[] = [];
    for (const entry of visible) {
      const month = new Date(entry.date).toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const last = months[months.length - 1];
      if (last?.title === month) last.data.push(entry);
      else months.push({ title: month, data: [entry] });
    }
    return months;
  }, [entries, filter]);

  const tabs = [
    { key: "all", label: "All", count: entries.length },
    ...kinds.map((kind) => ({ ...kind, count: entries.filter((entry) => entry.kind === kind.key).length })),
  ];

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScreenHeader title={title} subtitle={subtitle} />
      <StatusFilterTabs options={tabs} selected={filter} onSelect={setFilter} />

      {(isFetching || isLoading) && entries.length === 0 ? (
        <DetailSkeleton rows={4} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(entry) => `${entry.kind}-${entry.id}`}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState icon={emptyIcon} message={emptyMessage} />}
          renderSectionHeader={({ section }) => (
            <Text
              className="text-[12px] font-semibold"
              style={{ color: colors.textSecondary, paddingTop: 16, paddingBottom: 8 }}
            >
              {section.title}
            </Text>
          )}
          renderItem={({ item, index, section }) => (
            <HistoryRow
              entry={item}
              desktop={desktopWeb}
              first={index === 0}
              last={index === section.data.length - 1}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
};

interface HistoryRowProps {
  entry: HistoryEntry;
  desktop: boolean;
  first: boolean;
  last: boolean;
}

/** Desktop: rows of one bordered list per month. Phones: separate cards, as on the My responses screens. */
const HistoryRow: React.FC<HistoryRowProps> = ({ entry, desktop, first, last }) => {
  const { colors } = useTheme();
  const top = first ? 12 : 0;
  const bottom = last ? 12 : 0;

  return (
    <Pressable
      onPress={entry.onPress}
      disabled={!entry.onPress}
      accessibilityRole={entry.onPress ? "button" : undefined}
      accessibilityLabel={`${entry.title}. ${entry.subtitle}. ${entry.status.label}. ${formatShortDate(entry.date)}`}
      className="flex-row items-center gap-3"
      style={{
        paddingHorizontal: desktop ? 16 : 14,
        paddingVertical: desktop ? 12 : 14,
        backgroundColor: colors.backgroundSecondary,
        borderColor: colors.border,
        borderWidth: 1,
        ...(desktop
          ? {
              borderBottomWidth: last ? 1 : 0,
              borderTopLeftRadius: top,
              borderTopRightRadius: top,
              borderBottomLeftRadius: bottom,
              borderBottomRightRadius: bottom,
            }
          : { borderRadius: 14, marginBottom: 10 }),
      }}
    >
      <View
        className="w-9 h-9 rounded-[10px] items-center justify-center"
        style={{ backgroundColor: colors.backgroundElement }}
      >
        <MaterialCommunityIcons name={entry.icon} size={18} color={colors.textSecondary} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text className="text-[14px] font-semibold" style={{ color: colors.text }} numberOfLines={1}>
          {entry.title}
        </Text>
        <Text className="text-[12px] mt-0.5" style={{ color: colors.textSecondary }} numberOfLines={1}>
          {entry.subtitle}
        </Text>
        {entry.value && !desktop ? (
          <Text className="text-[13px] font-semibold mt-1" style={{ color: colors.text }}>
            {entry.value}
          </Text>
        ) : null}
      </View>
      {entry.value && desktop ? (
        <Text className="text-[13px] font-semibold" style={{ color: colors.text, fontVariant: ["tabular-nums"] }}>
          {entry.value}
        </Text>
      ) : null}
      <View
        style={
          desktop
            ? { flexDirection: "row-reverse", alignItems: "center", width: 190, justifyContent: "space-between" }
            : { alignItems: "flex-end", gap: 6 }
        }
      >
        <Text className="text-[12px]" style={{ color: colors.textSecondary }}>
          {formatShortDate(entry.date)}
        </Text>
        <Badge label={entry.status.label} icon={entry.status.icon} tone={entry.status.tone} size="sm" />
      </View>
    </Pressable>
  );
};

export default HistoryScreen;
