import { View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

/** Blue is open, amber is waiting, green went well, red did not, grey is not active. */
export type TagTone = "blue" | "amber" | "green" | "red" | "grey";

const TONES = {
  blue: { box: "bg-tint", ink: "onTint" },
  amber: { box: "bg-amberTint", ink: "amber" },
  green: { box: "bg-greenTint", ink: "green" },
  red: { box: "bg-redTint", ink: "red" },
  grey: { box: "bg-sunken", ink: "quiet" },
} as const;

/** The icon carries the meaning too, for people who can't tell the colours apart. */
export function Tag({ label, tone, icon }: { label: string; tone: TagTone; icon: IconName }) {
  const { box, ink } = TONES[tone];
  return (
    <View className={`flex-row items-center gap-1 self-start rounded-md px-2 py-0.5 ${box}`}>
      <Icon name={icon} size={14} tone={ink} />
      <Text kind="small" tone={ink} numberOfLines={1} className="font-semibold">
        {label}
      </Text>
    </View>
  );
}
