import { View } from "react-native";
import { AppTile, type AppName } from "./app-label";
import { Icon, type IconName } from "./icon";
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
}

/** One notification. It opens the record it is about. */
export function NoticeRow({ app, icon = "shield-check-outline", title, note, isNew = false, ...tap }: NoticeRowProps) {
  return (
    <Tappable
      {...tap}
      label={`${isNew ? "New. " : ""}${title}. ${note}`}
      className="min-h-[62px] flex-row items-start gap-3 border-b border-line px-4 py-2.5"
      tapClassName="hover:bg-sunken active:bg-sunken"
    >
      {app ? (
        <AppTile app={app} size={36} />
      ) : (
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-greenTint">
          <Icon name={icon} size={18} tone="green" />
        </View>
      )}
      <View className="min-w-0 flex-1">
        <Text className={isNew ? "font-semibold" : "font-medium"}>{title}</Text>
        <Text kind="help" tone="faint">
          {note}
        </Text>
      </View>
      {isNew ? <View className="mt-3.5 h-2 w-2 rounded-full bg-primary" /> : null}
    </Tappable>
  );
}
