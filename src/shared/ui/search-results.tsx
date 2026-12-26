import type { Href } from "expo-router";
import { View } from "react-native";
import { AppTile, type AppName } from "./app-label";
import { Button, type ButtonProps } from "./button";
import { findMatch } from "./find-match";
import { Icon, type IconName } from "./icon";
import { Tappable } from "./tappable";
import { Text } from "./text";

export interface FoundItem {
  id: string;
  title: string;
  note?: string;
  app?: AppName;
  /** For something that isn't a record: a recent search, a page, a quick action. */
  icon?: IconName;
  /** Where it goes. Leave out with onPress for a recent search, which is typed again. */
  href?: Href;
  onPress?: () => void;
}

export interface FoundGroup {
  label: string;
  items: FoundItem[];
}

export interface SearchState {
  text: string;
  onChange: (text: string) => void;
  /** Recent searches and quick actions while nothing is typed, then what was found. */
  groups: FoundGroup[];
  isSearching: boolean;
  /** What to offer when nothing was found, such as asking on MediScope. */
  otherwise?: Pick<ButtonProps, "label" | "icon" | "onPress">;
  onClearRecent?: () => void;
}

interface FoundRowProps {
  item: FoundItem;
  search: string;
  id?: string;
  /** The row the arrow keys are on. */
  isActive?: boolean;
  onOpen: () => void;
}

export function FoundRow({ item, search, id, isActive = false, onOpen }: FoundRowProps) {
  return (
    <View nativeID={id} className={`rounded-lg ${isActive ? "web:md:bg-tint" : ""}`}>
      <Tappable
        href={item.href}
        onPress={() => {
          item.onPress?.();
          onOpen();
        }}
        label={[item.title, item.note].filter(Boolean).join(". ")}
        className="min-h-[62px] flex-row items-center gap-3 border-b border-line py-2.5 web:md:min-h-[50px] web:md:rounded-lg web:md:border-0 web:md:px-2.5 web:md:py-1.5"
        tapClassName={`active:bg-sunken ${isActive ? "" : "web:md:hover:bg-sunken"}`}
      >
        {item.app ? (
          <AppTile app={item.app} size={36} />
        ) : (
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-sunken">
            <Icon name={item.icon ?? "magnify"} size={18} />
          </View>
        )}
        <View className="min-w-0 flex-1">
          <Text kind="bare" numberOfLines={1} className="text-[16px] font-semibold leading-[22px] web:md:text-body-pc web:md:font-medium">
            {findMatch(item.title, search).map((part, index) => (
              <Text key={index} kind="bare" className={part.isMatch ? "web:md:bg-amberTint" : ""}>
                {part.text}
              </Text>
            ))}
          </Text>
          {item.note ? (
            <Text kind="help" tone="faint" numberOfLines={1}>
              {item.note}
            </Text>
          ) : null}
        </View>
        {isActive ? (
          <Text kind="small" tone="quiet" className="hidden web:md:flex">
            Open
          </Text>
        ) : null}
      </Tappable>
    </View>
  );
}

export function NothingFound({ text, otherwise }: Pick<SearchState, "text" | "otherwise">) {
  return (
    <View className="items-center gap-1 px-6 py-10">
      <Text kind="strong" role="status" className="text-center">{`Nothing found for “${text.trim()}”`}</Text>
      <Text tone="quiet" className="text-center">
        Check the spelling, or try a shorter word.
      </Text>
      {otherwise ? (
        <View className="pt-3">
          <Button kind="tint" {...otherwise} />
        </View>
      ) : null}
    </View>
  );
}
