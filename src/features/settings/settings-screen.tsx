import { Redirect } from "expo-router";
import { ScrollView } from "react-native";
import { useMe } from "@/features/auth/me";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { useThemeStore } from "@/shared/theme/theme-store";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { SETTINGS, type SettingsPlace } from "./places";

const THEMES = { light: "Light", dark: "Dark", system: "Same as my phone" } as const;

/** The list of them, on a phone. A PC has it beside every one of them. */
export function SettingsScreen() {
  const layout = useLayout();
  const me = useMe();
  const { links } = useFrame();
  const themeMode = useThemeStore((state) => state.themeMode);
  if (layout !== "phone") return <Redirect href={links.profile} />;
  const now: Partial<Record<SettingsPlace["id"], string>> = {
    verification: STATUS_WORDS.kyc[me.verification].label,
    facilities: String(me.facilities.length || ""),
    appearance: THEMES[themeMode],
  };
  return (
    <Page title="Settings" back={{ label: "Account", href: links.account }}>
      <ScrollView contentContainerClassName="gap-5 p-4 pb-8">
        {SETTINGS.map(({ label, places }) => (
          <MenuGroup key={label} title={label}>
            {places.map(({ id, ...place }) => (
              <MenuRow key={id} {...place} value={now[id] || undefined} />
            ))}
          </MenuGroup>
        ))}
      </ScrollView>
    </Page>
  );
}
