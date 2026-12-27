import type { ReactNode } from "react";
import { View } from "react-native";
import { Avatar } from "./avatar";
import { Count } from "./count";
import { Icon } from "./icon";
import { Tappable, type TapProps } from "./tappable";
import { Text } from "./text";

interface PersonRowProps extends TapProps {
  name: string;
  color?: string | null;
  imageUrl?: string | null;
  note: string;
  /** "18 min", "2 days" */
  end?: string;
  unread?: number;
  /** A green shield at the end. */
  isVerified?: boolean;
  /** A status at the end, instead of a number. */
  tag?: ReactNode;
  /** A line under it on a phone, for a list from edge to edge. */
  hasLine?: boolean;
}

/** A person or facility in a list: chats, members, people waiting for review. */
export function PersonRow({ name, color, imageUrl, note, end, unread = 0, isVerified = false, tag, hasLine = false, isSelected, ...tap }: PersonRowProps) {
  const quiet = isSelected ? "quiet" : "faint";
  return (
    <Tappable
      {...tap}
      isSelected={isSelected}
      className={`min-h-[62px] flex-row items-center gap-3 px-4 py-2.5 ${hasLine ? "border-b border-line web:md:border-b-0" : ""} ${isSelected ? "bg-tint" : ""}`}
      tapClassName={isSelected ? "" : "hover:bg-sunken active:bg-sunken"}
    >
      <Avatar name={name} color={color} imageUrl={imageUrl} size={44} />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text kind="strong" numberOfLines={1} className="mr-auto shrink">
            {name}
          </Text>
          {end ? (
            <Text kind="small" tone={quiet} numberOfLines={1} className="shrink-0">
              {end}
            </Text>
          ) : null}
        </View>
        <View className="flex-row items-center gap-2">
          <Text
            kind="help"
            tone={unread ? "text" : quiet}
            numberOfLines={1}
            className={`mr-auto shrink ${unread ? "font-medium" : ""}`}
          >
            {note}
          </Text>
          <Count value={unread} label="unread" />
        </View>
      </View>
      {tag ? <View className="shrink-0">{tag}</View> : null}
      {isVerified ? (
        <View accessible aria-label="Verified">
          <Icon name="shield-check-outline" size={20} tone="green" />
        </View>
      ) : null}
    </Tappable>
  );
}
