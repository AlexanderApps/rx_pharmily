import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useTheme } from "@/shared/theme/use-theme";

const { Trigger } = NativeTabs;

const TABS = [
  { name: "index", label: "Home", icon: "home-outline", iconOn: "home" },
  { name: "apps", label: "Apps", icon: "apps", iconOn: "apps" },
  { name: "account", label: "Account", icon: "account-outline", iconOn: "account" },
] as const;

/** Home, Apps and Account, drawn by the phone itself. A record or form opens over them. */
export function TabsLayout() {
  const { colors } = useTheme();
  return (
    <NativeTabs
      backgroundColor={colors.page}
      indicatorColor={colors.tint}
      iconColor={{ default: colors.quiet, selected: colors.onTint }}
      labelStyle={{ default: { color: colors.quiet }, selected: { color: colors.text } }}
    >
      {TABS.map(({ name, label, icon, iconOn }) => (
        <Trigger key={name} name={name}>
          <Trigger.Label>{label}</Trigger.Label>
          <Trigger.Icon
            src={{
              default: <Trigger.VectorIcon family={MaterialCommunityIcons} name={icon} />,
              selected: <Trigger.VectorIcon family={MaterialCommunityIcons} name={iconOn} />,
            }}
          />
        </Trigger>
      ))}
    </NativeTabs>
  );
}
