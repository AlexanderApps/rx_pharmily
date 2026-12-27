import { View } from "react-native";
import { AppTile, type AppName } from "./app-label";
import { Icon, type IconName } from "./icon";
import { IconButton } from "./icon-button";
import { Tappable, type TapProps } from "./tappable";
import { Text } from "./text";

interface NoticeRowProps extends TapProps {
  /** The app it comes from. Leave out for one about the account itself. */
  app?: AppName;
  icon?: IconName;
  title: string;
  /** "RFQ-0241 · 5 min" */
  note: string;
  isNew?: boolean;
  /** At the end of the first line, where the note has no room for it. */
  time?: string;
  /** Without the line under it, for the last one in a card. */
  isLast?: boolean;
  /** Adds a cross at the end. */
  onRemove?: () => Promise<unknown>;
}

/** One notification. It opens the record it is about. */
export function NoticeRow({ app, icon, title, note, isNew = false, time, isLast = false, onRemove, ...tap }: NoticeRowProps) {
  const line = isLast ? "" : "border-b border-line";
  const row = (
    <Tappable
      {...tap}
      label={`${isNew ? "New. " : ""}${title}. ${note}${time ? `. ${time}` : ""}`}
      className={`min-h-[62px] flex-row items-start gap-3 py-2.5 pl-4 ${onRemove ? "min-w-0 flex-1 pr-1" : `pr-4 ${line}`}`}
      tapClassName="hover:bg-sunken active:bg-sunken"
    >
      {app ? (
        <AppTile app={app} icon={icon} size={36} />
      ) : (
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-greenTint">
          <Icon name={icon ?? "shield-check-outline"} size={18} tone="green" />
        </View>
      )}
      <View className="min-w-0 flex-1">
        <View className="flex-row gap-2.5">
          <Text className={`flex-1 ${isNew ? "font-semibold" : "font-medium"}`}>{title}</Text>
          {time ? (
            <Text kind="help" tone="faint" className="shrink-0 pt-px">
              {time}
            </Text>
          ) : null}
        </View>
        <Text kind="help" tone={time ? "quiet" : "faint"}>
          {note}
        </Text>
      </View>
      {isNew ? (
        <View className="mt-3.5 h-2 w-2 rounded-full bg-primary" />
      ) : time ? (
        // The times stay in one line with those of the new ones.
        <View className="w-2" />
      ) : null}
    </Tappable>
  );
  if (!onRemove) return row;
  return (
    <View className={`flex-row items-start pr-1 ${line}`}>
      {row}
      <View className="pt-1.5 web:md:pt-3">
        <IconButton icon="close" label={`Remove "${title}"`} onPress={onRemove} />
      </View>
    </View>
  );
}
