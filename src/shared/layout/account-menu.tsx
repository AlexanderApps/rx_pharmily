import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useThemeStore, type ThemeMode } from "@/shared/theme/theme-store";
import { Avatar } from "@/shared/ui/avatar";
import { DropPanel } from "@/shared/ui/drop-panel";
import { Icon, type IconName } from "@/shared/ui/icon";
import { Tappable, type TapProps } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { webProps } from "@/shared/ui/web-props";
import { useFrame } from "./frame-context";

export const THEME_VIEWS: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

/** The initials at the end of the top bar. */
export function AccountMenu() {
  const { person, links, onSignOut } = useFrame();
  const { themeMode, setThemeMode } = useThemeStore();
  const anchor = useRef<View>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <View>
      <Pressable
        ref={anchor}
        role="button"
        aria-label={`Account, ${person.name}`}
        aria-expanded={isOpen}
        onPress={() => setIsOpen(!isOpen)}
        className="rounded-full hover:opacity-90"
        {...webProps({ "aria-haspopup": "dialog", dataSet: { tip: "Account" } })}
      >
        <Avatar {...person} size={36} />
      </Pressable>
      <DropPanel title="Account" isOpen={isOpen} onClose={close} anchor={anchor} minWidth={264} isAtEnd holdsFocus>
        <View className="p-1.5">
          <View className="flex-row items-center gap-2.5 px-2.5 pb-3 pt-2">
            <Avatar {...person} size={36} />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="font-semibold">
                {person.name}
              </Text>
              {person.facility ? (
                <Text kind="help" tone="faint" numberOfLines={1}>
                  {person.facility}
                </Text>
              ) : null}
            </View>
          </View>
          <Line />
          <AccountRow icon="card-account-details-outline" label="My profile" href={links.profile} onPress={close} />
          <AccountRow icon="domain" label="My facilities" href={links.facilities} onPress={close} />
          <AccountRow icon="history" label="History" href={links.history} onPress={close} />
          <AccountRow icon="cog-outline" label="Settings" href={links.settings} onPress={close} />
          <Line />
          <View className="items-center py-1">
            <ViewTabs label="Colours" views={THEME_VIEWS} value={themeMode} onChange={setThemeMode} />
          </View>
          <Line />
          <AccountRow
            icon="logout"
            label="Log out"
            isDanger
            onPress={() => {
              close();
              onSignOut();
            }}
          />
        </View>
      </DropPanel>
    </View>
  );
}

const Line = () => <View className="my-1 h-px bg-line" />;

function AccountRow({ icon, label, isDanger, ...tap }: TapProps & { icon: IconName; label: string; isDanger?: boolean }) {
  return (
    <Tappable
      {...tap}
      className="min-h-[34px] flex-row items-center gap-2.5 rounded-md px-2.5"
      tapClassName="hover:bg-sunken active:bg-press"
    >
      <Icon name={icon} size={18} tone={isDanger ? "red" : "quiet"} />
      <Text tone={isDanger ? "red" : "text"} className="font-medium">
        {label}
      </Text>
    </Tappable>
  );
}
