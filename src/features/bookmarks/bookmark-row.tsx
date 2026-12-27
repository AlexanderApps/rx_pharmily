import type { Href } from "expo-router";
import { View } from "react-native";
import { APPS, AppTile } from "@/shared/ui/app-label";
import { IconButton } from "@/shared/ui/icon-button";
import { Tag } from "@/shared/ui/tag";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { BOOKMARK_SECTIONS, type BookmarkItem } from "./api";

interface BookmarkRowProps {
  item: BookmarkItem;
  /** Nothing for one that can't be opened any more. */
  href?: Href;
  isSelected?: boolean;
  onRemove: () => void;
}

/** A card with its own bookmark button on a phone. */
export function BookmarkCard({ item, href, onRemove }: BookmarkRowProps) {
  const { app } = BOOKMARK_SECTIONS[item.type];
  return (
    <View className="flex-row items-center rounded-2xl border border-line bg-card pr-1.5">
      <Tappable
        href={href}
        className="min-w-0 flex-1 flex-row items-center gap-3 rounded-2xl py-3 pl-3.5"
        tapClassName="active:opacity-70"
      >
        <AppTile app={app} />
        <View className="min-w-0 flex-1">
          <Text kind="help" tone="faint" numberOfLines={1}>
            <Text kind="help" tone={app} className="font-semibold">
              {APPS[app].label}
            </Text>
            {item.code ? ` · ${item.code}` : ""}
          </Text>
          <Title item={item} />
          {item.who ? (
            <Text kind="help" tone="quiet" numberOfLines={1}>
              {item.who}
            </Text>
          ) : null}
          <View className="flex-row pt-1">
            <Standing item={item} />
          </View>
        </View>
      </Tappable>
      <IconButton icon="bookmark" label={`Remove bookmark, ${item.title}`} isOn isBare onPress={onRemove} />
    </View>
  );
}

/** A flat row beside the open record on a PC. The record has the button, unless it is gone. */
export function BookmarkRow({ item, href, isSelected, onRemove }: BookmarkRowProps) {
  const { app } = BOOKMARK_SECTIONS[item.type];
  return (
    <View className={`flex-row items-center border-b border-line ${isSelected ? "bg-tint" : ""}`}>
      <Tappable
        href={href}
        isSelected={isSelected}
        className="min-w-0 flex-1 flex-row gap-3 px-4 py-[11px]"
        tapClassName={isSelected ? "hover:bg-tintHover" : "hover:bg-sunken active:bg-sunken"}
      >
        <AppTile app={app} size={36} />
        <View className="min-w-0 flex-1">
          <View className="min-h-[18px] flex-row items-center gap-1.5">
            <Text kind="help" tone={isSelected ? "quiet" : "faint"} numberOfLines={1} className="mr-auto shrink tabular-nums">
              {item.code ?? APPS[app].label}
            </Text>
            <Standing item={item} isSelected={isSelected} />
          </View>
          <Title item={item} />
          {item.who ? (
            <Text kind="help" tone={isSelected ? "quiet" : "faint"} numberOfLines={1}>
              {item.who}
            </Text>
          ) : null}
        </View>
      </Tappable>
      {item.isGone ? (
        <View className="pr-2">
          <IconButton icon="bookmark-off-outline" label={`Remove bookmark, ${item.title}`} onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

const Title = ({ item }: { item: BookmarkItem }) => (
  <Text
    kind="bare"
    tone={item.tag ? "quiet" : "text"}
    numberOfLines={2}
    className="text-[16px] font-semibold leading-[22px] web:md:text-body-pc"
  >
    {item.title}
  </Text>
);

/** When it closes, or what became of it. */
function Standing({ item, isSelected }: { item: BookmarkItem; isSelected?: boolean }) {
  if (item.tag) return <Tag {...item.tag} />;
  if (!item.end) return null;
  return (
    <Text
      kind="help"
      tone={item.isSoon ? "amber" : isSelected ? "quiet" : "faint"}
      numberOfLines={1}
      className={`shrink-0 ${item.isSoon ? "font-semibold" : ""}`}
    >
      {item.end}
    </Text>
  );
}
