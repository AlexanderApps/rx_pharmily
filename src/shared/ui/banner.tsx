import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./icon";
import type { TagTone } from "./tag";
import { Text } from "./text";

const TONES = {
  blue: { box: "bg-tint", ink: "onTint" },
  amber: { box: "bg-amberTint", ink: "amber" },
  green: { box: "bg-greenTint", ink: "green" },
  red: { box: "bg-redTint", ink: "red" },
  grey: { box: "bg-sunken", ink: "quiet" },
} as const;

interface BannerProps {
  tone: TagTone;
  icon: IconName;
  /** The point, in bold. Leave out for a plain remark. */
  title?: string;
  text?: string;
  action?: { label: string; onPress: () => void };
  /** The text goes on its own line, for a note about the whole page. */
  isTall?: boolean;
}

/** One line about the page or record it sits on. */
export function Banner({ tone, icon, title, text, action, isTall = false }: BannerProps) {
  const { box, ink } = TONES[tone];
  return (
    <View className={`flex-row items-center gap-2.5 rounded-xl py-1.5 pl-3.5 pr-2 web:md:rounded-[10px] ${box}`}>
      <Icon name={icon} size={20} tone={ink} />
      <Text tone={ink} className="min-w-0 flex-1 py-1.5">
        {title ? (
          <Text tone={ink} className="font-semibold">
            {title}
          </Text>
        ) : null}
        {text ? `${!title ? "" : isTall ? "\n" : " "}${text}` : null}
      </Text>
      {action ? (
        <Pressable
          role="button"
          onPress={action.onPress}
          hitSlop={8}
          className="min-h-9 justify-center rounded-md px-2 active:opacity-70 web:md:min-h-8"
        >
          <Text kind="button" tone={ink} className="underline">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
