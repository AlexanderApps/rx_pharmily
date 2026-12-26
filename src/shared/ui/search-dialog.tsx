import { router } from "expo-router";
import { useId, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { INPUT_CLASS } from "./field";
import { Icon } from "./icon";
import { FoundRow, NothingFound, type SearchState } from "./search-results";
import { Text } from "./text";
import { webProps, type WebKey } from "./web-props";

const Key = ({ children }: { children: string }) => (
  <View className="min-w-6 items-center rounded-[5px] border border-line bg-page px-1.5 py-px">
    <Text kind="small" tone="quiet">
      {children}
    </Text>
  </View>
);

/** Search on a PC, from Ctrl K or the box in the top bar. Phones have SearchScreen. */
export function SearchDialog({ onClose, ...search }: SearchState & { onClose: () => void }) {
  const { colors } = useTheme();
  const id = useId();
  const { text, groups, isSearching } = search;
  const items = groups.flatMap((group) => group.items);
  // Starts on the best match, and goes back to it when the text changes.
  const [place, setPlace] = useState({ text, index: 0 });
  const active = place.text === text ? Math.min(place.index, items.length - 1) : 0;

  const move = (index: number) => {
    setPlace({ text, index });
    document.getElementById(`${id}-${index}`)?.scrollIntoView({ block: "nearest" });
  };
  const onKey = (event: WebKey) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (items.length) move((active + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
  };
  const openActive = () => {
    const item = items[active];
    if (!item) return;
    item.onPress?.();
    if (!item.href) return;
    onClose();
    router.push(item.href);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center px-6 pt-[10vh]">
        <Pressable aria-hidden tabIndex={-1} onPress={onClose} className="absolute inset-0 bg-black/45" />
        <View
          role="dialog"
          aria-label="Search"
          className="max-h-[70vh] w-full max-w-[600px] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
        >
          <View className="h-[52px] flex-row items-center gap-3.5 border-b border-line px-4">
            <Icon name="magnify" size={20} tone="faint" />
            <TextInput
              value={text}
              onChangeText={search.onChange}
              onSubmitEditing={openActive}
              submitBehavior="submit"
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              role="combobox"
              aria-label="Search"
              aria-expanded={items.length > 0}
              placeholder="Search medicine, facility or code"
              placeholderTextColor={colors.faint}
              selectionColor={colors.primary}
              className={`${INPUT_CLASS} web:md:!text-[16px]`}
              {...webProps({
                onKeyPress: onKey,
                "aria-controls": id,
                "aria-activedescendant": items.length ? `${id}-${active}` : undefined,
              })}
            />
            {isSearching ? <ActivityIndicator size={18} color={colors.primary} aria-label="Searching" /> : null}
            <Pressable role="button" aria-label="Close search" onPress={onClose}>
              <Key>Esc</Key>
            </Pressable>
          </View>
          <ScrollView nativeID={id} keyboardShouldPersistTaps="handled" contentContainerClassName="p-1.5">
            {groups.map((group, at) => {
              const before = groups.slice(0, at).reduce((sum, { items: earlier }) => sum + earlier.length, 0);
              return (
                <View key={group.label} role="group" aria-label={group.label}>
                  <Text kind="small" tone="quiet" className="px-2.5 pb-1 pt-2.5 font-medium">
                    {group.label}
                  </Text>
                  {group.items.map((item, index) => (
                    <FoundRow
                      key={item.id}
                      id={`${id}-${before + index}`}
                      item={item}
                      search={text}
                      isActive={before + index === active}
                      onOpen={item.href ? onClose : () => {}}
                    />
                  ))}
                </View>
              );
            })}
            {!items.length && text.trim() && !isSearching ? <NothingFound {...search} /> : null}
          </ScrollView>
          {items.length ? (
            <View aria-hidden className="flex-row items-center gap-1 border-t border-line px-4 py-2">
              <Key>↑</Key>
              <Key>↓</Key>
              <Text kind="small" tone="quiet" className="mr-3">
                to move
              </Text>
              <Key>Enter</Key>
              <Text kind="small" tone="quiet">
                to open
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
