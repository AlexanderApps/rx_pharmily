import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/shared/ui/button";
import { SearchField } from "@/shared/ui/search-field";
import { FoundRow, NothingFound } from "@/shared/ui/search-results";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { useFrame } from "./frame-context";
import { Page } from "./page";

const ALL = "All";

/** Search on a phone: the keyboard is open, and the last searches are underneath. */
export function SearchScreen() {
  const { search } = useFrame();
  const { text, groups, isSearching, onClearRecent } = search;
  const [view, setView] = useState(ALL);
  const isTyping = !!text.trim();
  const count = groups.reduce((sum, group) => sum + group.items.length, 0);
  // A group can be gone after the next letter.
  const shown = isTyping && groups.some((group) => group.label === view) ? view : ALL;

  return (
    <Page
      title="Search"
      phoneHeader={<SearchField label="Search RxPharmily" value={text} onChange={search.onChange} isAutoFocused />}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="px-4 pb-6">
        {isTyping && count ? (
          <View className="pt-3">
            <ViewTabs
              label="Show"
              value={shown}
              onChange={setView}
              views={[
                { value: ALL, label: `All ${count}` },
                ...groups.map(({ label, items }) => ({ value: label, label: `${label} ${items.length}` })),
              ]}
            />
          </View>
        ) : null}
        {groups
          .filter((group) => shown === ALL || group.label === shown)
          .map((group, index) => (
            <View key={group.label} role="group" aria-label={group.label}>
              {isTyping ? null : (
                <View className="min-h-12 flex-row items-center pt-2">
                  <Text kind="label" tone="quiet" className="mr-auto">
                    {group.label}
                  </Text>
                  {!index && onClearRecent ? <Button kind="plain" label="Clear" onPress={onClearRecent} /> : null}
                </View>
              )}
              {group.items.map((item) => (
                <FoundRow key={item.id} item={item} search={text} onOpen={() => {}} />
              ))}
            </View>
          ))}
        {isTyping && !count ? (
          isSearching ? (
            <View className="pt-3">
              <RowsSkeleton count={4} hasTile />
            </View>
          ) : (
            <NothingFound {...search} />
          )
        ) : null}
      </ScrollView>
    </Page>
  );
}
