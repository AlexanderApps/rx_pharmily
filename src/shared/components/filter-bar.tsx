import React from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Radii } from "@/shared/constants/radii";
import { Typography } from "@/shared/constants/typography";
import { STATE_LAYER, focusRingStyle } from "@/shared/constants/state-layer";
import { noSelectStyle } from "@/shared/constants/text-selection";
import Chip from "@/shared/components/chip";
import IconButton from "@/shared/components/icon-button";

export interface FilterBarStatusOption {
  value: string;
  label: string;
}

export interface FilterBarActiveFilter {
  key: string;
  /** Shown on the chip, e.g. "Status: Draft". */
  label: string;
  onRemove: () => void;
}

interface FilterBarProps {
  searchValue: string;
  onSearchChange: (text: string) => void;
  searchPlaceholder?: string;
  searchAccessibilityLabel?: string;
  /** Optional segmented status filter (one Chip per option). */
  statusOptions?: FilterBarStatusOption[];
  statusValue?: string;
  onStatusChange?: (value: string) => void;
  statusAccessibilityLabel?: string;
  /** Removable chips for each active filter. */
  activeFilters?: FilterBarActiveFilter[];
  onClearAll?: () => void;
  /** Result count, announced politely when it changes. */
  resultCount?: number;
  resultNoun?: { singular: string; plural: string };
  /** Slot for a trailing control, e.g. a ViewToggle. */
  trailing?: React.ReactNode;
}

const RemovableChip = React.forwardRef<View, Pick<FilterBarActiveFilter, "label" | "onRemove">>(
  ({ label, onRemove }, ref) => {
  const { colors } = useTheme();
  return (
    <Pressable
      ref={ref}
      onPress={onRemove}
      role="button"
      accessibilityLabel={`Remove filter ${label}`}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
    >
      {({ hovered, pressed, focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        <View
          style={[
            {
              height: 28,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingLeft: 10,
              paddingRight: 6,
              borderRadius: Radii.sm,
              backgroundColor: colors.primaryContainer,
            },
            focusRingStyle(focused, colors.focusRing),
          ]}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: Radii.sm,
              backgroundColor: colors.onPrimaryContainer,
              opacity: pressed ? STATE_LAYER.pressed : hovered ? STATE_LAYER.hover : 0,
            }}
          />
          <Text
            numberOfLines={1}
            style={{ ...Typography.label, color: colors.onPrimaryContainer, ...noSelectStyle }}
          >
            {label}
          </Text>
          <MaterialCommunityIcons name="close" size={14} color={colors.onPrimaryContainer} />
        </View>
      )}
    </Pressable>
  );
  },
);
RemovableChip.displayName = "RemovableChip";

const ANNOUNCE_DELAY_MS = 600;

const FilterBar: React.FC<FilterBarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search",
  searchAccessibilityLabel,
  statusOptions,
  statusValue,
  onStatusChange,
  statusAccessibilityLabel = "Filter by status",
  activeFilters = [],
  onClearAll,
  resultCount,
  resultNoun = { singular: "result", plural: "results" },
  trailing,
}) => {
  const { colors } = useTheme();
  const [searchFocused, setSearchFocused] = React.useState(false);
  const hasActive = activeFilters.length > 0;

  // Focus management (web only): after a removal or a cleared search the
  // activated control unmounts, so focus would fall back to <body>.
  const searchRef = React.useRef<TextInput>(null);
  const chipRefs = React.useRef<Array<View | null>>([]);
  const pendingChipFocus = React.useRef<number | null>(null);
  React.useEffect(() => {
    const index = pendingChipFocus.current;
    if (index === null || Platform.OS !== "web") return;
    pendingChipFocus.current = null;
    if (activeFilters.length === 0) searchRef.current?.focus();
    else chipRefs.current[Math.min(index, activeFilters.length - 1)]?.focus();
  }, [activeFilters.length]);

  // The visible count updates immediately; the live-region text lags so a
  // screen reader is not interrupted on every keystroke.
  const [announced, setAnnounced] = React.useState(resultCount);
  React.useEffect(() => {
    const t = setTimeout(() => setAnnounced(resultCount), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(t);
  }, [resultCount]);

  return (
    <View role="group" aria-label="Filters" style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <View
          {...({ dataSet: { field: "true" } } as object)}
          style={[
            {
              flexGrow: 1,
              flexBasis: 220,
              maxWidth: 360,
              height: 36,
              flexDirection: "row",
              alignItems: "center",
              paddingLeft: 10,
              borderRadius: Radii.sm,
              borderWidth: 1,
              borderColor: searchFocused ? colors.focusRing : colors.borderStrong,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <MaterialCommunityIcons name="magnify" size={18} color={colors.textSecondary} />
          <TextInput
            ref={searchRef}
            value={searchValue}
            onChangeText={onSearchChange}
            placeholder={searchPlaceholder}
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel={searchAccessibilityLabel ?? searchPlaceholder}
            returnKeyType="search"
            autoCorrect={false}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            style={[
              {
                flex: 1,
                height: 34,
                paddingHorizontal: 8,
                color: colors.text,
                ...Typography.body,
              },
              // The border above already signals focus; suppress the
              // browser's default outline so it is not doubled.
              { outlineStyle: "none" } as object,
            ]}
          />
          {searchValue.length > 0 ? (
            <IconButton
              icon="close"
              iconSize={16}
              size={32}
              accessibilityLabel="Clear search"
              onPress={() => {
                onSearchChange("");
                if (Platform.OS === "web") searchRef.current?.focus();
              }}
            />
          ) : null}
        </View>

        {statusOptions && statusOptions.length > 0 ? (
          <View
            role="group"
            aria-label={statusAccessibilityLabel}
            style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}
          >
            {statusOptions.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={statusValue === option.value}
                onPress={() => onStatusChange?.(option.value)}
              />
            ))}
          </View>
        ) : null}

        {trailing ? <View style={{ marginLeft: "auto" }}>{trailing}</View> : null}
      </View>

      {hasActive || resultCount !== undefined ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {resultCount !== undefined ? (
            <>
              <Text
                aria-hidden
                style={{ ...Typography.label, color: colors.textSecondary, fontVariant: ["tabular-nums"] }}
              >
                {resultCount} {resultCount === 1 ? resultNoun.singular : resultNoun.plural}
              </Text>
              <Text
                aria-live="polite"
                style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}
              >
                {announced ?? resultCount} {(announced ?? resultCount) === 1 ? resultNoun.singular : resultNoun.plural}
              </Text>
            </>
          ) : null}
          {activeFilters.map((f, i) => (
            <RemovableChip
              key={f.key}
              ref={(el) => {
                chipRefs.current[i] = el;
              }}
              label={f.label}
              onRemove={() => {
                pendingChipFocus.current = i;
                f.onRemove();
              }}
            />
          ))}
          {activeFilters.length > 1 && onClearAll ? (
            <Pressable onPress={onClearAll} role="button" accessibilityLabel="Clear all filters">
              {({ focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
                <Text
                  style={[
                    { ...Typography.label, color: colors.primary, ...noSelectStyle },
                    focusRingStyle(focused, colors.focusRing) as object | null,
                  ]}
                >
                  Clear all
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

export default FilterBar;
