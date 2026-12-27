import { View } from "react-native";
import { Icon, type IconName } from "./icon";

const TONES = {
  blue: { box: "bg-tint", ink: "onTint" },
  amber: { box: "bg-amberTint", ink: "amber" },
  green: { box: "bg-greenTint", ink: "green" },
  red: { box: "bg-redTint", ink: "red" },
  grey: { box: "bg-sunken", ink: "quiet" },
  link: { box: "bg-linkTint", ink: "link" },
  chat: { box: "bg-chatTint", ink: "chat" },
  ad: { box: "bg-adTint", ink: "ad" },
  purple: { box: "bg-mediscopeTint", ink: "mediscope" },
} as const;

export type TileTone = keyof typeof TONES;

/** An icon on a coloured square, to tell the kinds in a list apart. The words beside it say the same. */
export function IconTile({ icon, tone }: { icon: IconName; tone: TileTone }) {
  const { box, ink } = TONES[tone];
  return (
    <View className={`h-10 w-10 items-center justify-center rounded-xl web:md:h-9 web:md:w-9 ${box}`}>
      <Icon name={icon} size={20} tone={ink} />
    </View>
  );
}
