import { Platform, Pressable, View } from "react-native";
import { useThemeStore, type ThemeMode } from "@/shared/theme/theme-store";
import { Icon, type IconName } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { useArrowKeys } from "@/shared/ui/use-arrow-keys";
import { useLayout } from "@/shared/layout/use-layout";
import { SettingsPage } from "./settings-page";

const MODES: { value: ThemeMode; icon: IconName; help: string }[] = [
  { value: "system", icon: "theme-light-dark", help: "Changes with it, by day and night" },
  { value: "light", icon: "white-balance-sunny", help: "Always" },
  { value: "dark", icon: "weather-night", help: "Always" },
];

/** Light or dark, on this phone or in this browser only. */
export function AppearanceScreen() {
  const isPhone = useLayout() === "phone";
  const { themeMode, setThemeMode } = useThemeStore();
  const names: Record<ThemeMode, string> = {
    system: Platform.OS !== "web" || isPhone ? "Same as my phone" : "Same as my computer",
    light: "Light",
    dark: "Dark",
  };
  const item = useArrowKeys(
    MODES.map(({ value }) => value),
    themeMode,
    setThemeMode,
  );
  return (
    <SettingsPage at="appearance" title="Appearance" note="Only on this device.">
      <View
        role="radiogroup"
        aria-label="Appearance"
        className="rounded-2xl border border-line bg-card web:md:max-w-[640px] web:md:rounded-xl web:md:bg-surface"
      >
        {MODES.map(({ value, icon, help }, index) => {
          const isChosen = value === themeMode;
          return (
            <Pressable
              key={value}
              role="radio"
              aria-checked={isChosen}
              aria-label={`${names[value]}. ${help}`}
              onPress={() => setThemeMode(value)}
              className={`min-h-[60px] flex-row items-center gap-3.5 px-3.5 py-2.5 hover:bg-sunken active:bg-sunken web:md:px-4 ${index ? "border-t border-line" : "rounded-t-2xl web:md:rounded-t-xl"} ${index === MODES.length - 1 ? "rounded-b-2xl web:md:rounded-b-xl" : ""}`}
              {...item(index)}
            >
              <Icon name={icon} size={22} tone={isChosen ? "primary" : "quiet"} />
              <View className="min-w-0 flex-1">
                <Text kind="strong">{names[value]}</Text>
                <Text kind="help" tone="faint">
                  {help}
                </Text>
              </View>
              <View
                className={`h-5 w-5 items-center justify-center rounded-full border ${isChosen ? "border-primary" : "border-faint"}`}
              >
                {isChosen ? <View className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </SettingsPage>
  );
}
