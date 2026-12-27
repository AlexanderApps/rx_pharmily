import type { ReactNode } from "react";
import { View } from "react-native";
import { FilterButton } from "./filter-button";
import { FilterGroup } from "./filter-group";
import type { StateViewProps } from "./state-view";
import { ViewTabs } from "./view-tabs";

interface ListHeadProps<V extends string> {
  views: { value: V; label: string }[];
  view: V;
  onView: (view: V) => void;
  search: ReactNode;
  filters?: ReactNode;
}

/** Over a section's list: its search and filters, and which of its lists is shown. */
export function ListHead<V extends string>({ views, view, onView, search, filters }: ListHeadProps<V>) {
  return (
    <View className="gap-3 px-4 py-3 web:md:flex-col-reverse web:md:border-b web:md:border-line web:md:px-3">
      <View className="flex-row items-center gap-2.5">
        <View className="min-w-0 flex-1">{search}</View>
        {filters}
      </View>
      <ViewTabs label="Show" views={views} value={view} onChange={onView} />
    </View>
  );
}

interface StatusFilterProps<T extends string> {
  statuses: T[];
  words: Record<T, { label: string }>;
  chosen: T[];
  onChange: (chosen: T[]) => void;
}

/** People tick the word they see. The database gets its own name for it. */
export function StatusFilter<T extends string>({ statuses, words, chosen, onChange }: StatusFilterProps<T>) {
  return (
    <FilterButton
      count={chosen.length}
      onClear={() => onChange([])}
      body={
        <FilterGroup
          label="Status"
          options={statuses.map((status) => words[status].label)}
          chosen={chosen.map((status) => words[status].label)}
          onChange={(labels) => onChange(statuses.filter((status) => labels.includes(words[status].label)))}
        />
      }
    />
  );
}

/** For a list that is empty because of its search or filters. */
export const noMatch = (what: string, onClear: () => void, text = "Try fewer words, or other filters."): StateViewProps => ({
  icon: "filter-remove-outline",
  title: `No ${what} match`,
  text,
  action: { label: "Clear all", kind: "outline", onPress: onClear },
});
