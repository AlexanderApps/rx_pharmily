import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Tappable, type TapProps } from "./tappable";
import { Text } from "./text";

const TILES = {
  rfq: "bg-rfqTint",
  mediscope: "bg-mediscopeTint",
  donation: "bg-donationTint",
  job: "bg-jobTint",
  link: "bg-linkTint",
  chat: "bg-chatTint",
  ad: "bg-adTint",
  amber: "bg-amberTint",
  red: "bg-redTint",
} as const;

interface AppProps extends TapProps {
  label: string;
  icon: IconName;
  tone: keyof typeof TILES;
}

/** Three across on a phone, as on the Apps tab. */
export function AppGrid({ children }: { children: ReactNode }) {
  return (
    <View className="-m-[5px] flex-row flex-wrap">
      {Children.map(children, (child) => (
        <View className="w-1/3 p-[5px] web:md:w-1/6">{child}</View>
      ))}
    </View>
  );
}

export function AppCard({ label, icon, tone, ...tap }: AppProps) {
  return (
    <Tappable
      {...tap}
      className="min-h-[108px] items-center justify-center gap-3 rounded-2xl border border-line bg-card py-4"
      tapClassName="hover:border-faint active:bg-sunken"
    >
      <View className={`h-[46px] w-[46px] items-center justify-center rounded-xl ${TILES[tone]}`}>
        <Icon name={icon} size={24} tone={tone} />
      </View>
      <Text kind="bare" numberOfLines={1} className="text-[13px] font-semibold leading-[18px]">
        {label}
      </Text>
    </Tappable>
  );
}

/** The round ones at the top of Home on a phone. */
export function Shortcut({ label, icon, tone, ...tap }: AppProps) {
  return (
    <Tappable {...tap} className="w-[68px] items-center gap-1.5" tapClassName="active:opacity-70">
      <View className={`h-[52px] w-[52px] items-center justify-center rounded-full ${TILES[tone]}`}>
        <Icon name={icon} size={24} tone={tone} />
      </View>
      <Text kind="small" tone="quiet" numberOfLines={1} className="font-medium">
        {label}
      </Text>
    </Tappable>
  );
}
