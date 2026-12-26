import { View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

/** Each app's name, icon and colour, the same everywhere. */
export const APPS = {
  rfq: { label: "RxRFQ", icon: "file-document-outline", pill: "border-rfq bg-rfqTint", tile: "bg-rfqTint" },
  mediscope: {
    label: "MediScope",
    icon: "heart-search",
    pill: "border-mediscope bg-mediscopeTint",
    tile: "bg-mediscopeTint",
  },
  donation: {
    label: "Donation",
    icon: "hand-heart-outline",
    pill: "border-donation bg-donationTint",
    tile: "bg-donationTint",
  },
  job: { label: "Job", icon: "briefcase-outline", pill: "border-job bg-jobTint", tile: "bg-jobTint" },
  link: { label: "RxLink", icon: "pill", pill: "border-link bg-linkTint", tile: "bg-linkTint" },
  chat: { label: "RxChat", icon: "chat-outline", pill: "border-chat bg-chatTint", tile: "bg-chatTint" },
  ad: { label: "RxAd", icon: "bullhorn-outline", pill: "border-ad bg-adTint", tile: "bg-adTint" },
} as const satisfies Record<string, { label: string; icon: IconName; pill: string; tile: string }>;

export type AppName = keyof typeof APPS;

/** The pill on a phone card. A PC table uses the coloured word on its own. */
export function AppLabel({ app, isPlain = false }: { app: AppName; isPlain?: boolean }) {
  const { label, pill } = APPS[app];
  const text = (
    <Text kind="small" tone={app} className="font-semibold">
      {label}
    </Text>
  );
  return isPlain ? text : <View className={`self-start rounded-full border px-2.5 py-0.5 ${pill}`}>{text}</View>;
}

export function AppTile({ app, icon, size = 44 }: { app: AppName; icon?: IconName; size?: 36 | 44 }) {
  const { icon: own, tile } = APPS[app];
  return (
    <View className={`items-center justify-center rounded-xl ${size === 44 ? "h-11 w-11" : "h-9 w-9"} ${tile}`}>
      <Icon name={icon ?? own} size={size / 2} tone={app} />
    </View>
  );
}
