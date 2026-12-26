import { Link, usePathname } from "expo-router";
import { Pressable, View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { webProps } from "@/shared/ui/web-props";
import { useFrame } from "./frame-context";

const TABS = [
  { key: "home", label: "Home", icon: "home-outline", iconOn: "home" },
  { key: "apps", label: "Apps", icon: "apps", iconOn: "apps" },
  { key: "account", label: "Account", icon: "account-outline", iconOn: "account" },
] as const;

/** The same three tabs for a phone's browser. */
export function PhoneTabs() {
  const pathname = usePathname();
  const { links } = useFrame();
  return (
    <View role="navigation" aria-label="Main" className="flex-row border-t border-line bg-page px-2 pb-3 pt-2">
      {TABS.map(({ key, label, icon, iconOn }) => {
        const isHere = pathname === links[key];
        return (
          <Link key={key} href={links[key]} replace asChild>
            <Pressable
              role="link"
              className="flex-1 items-center gap-1 rounded-xl py-0.5"
              {...webProps({ "aria-current": isHere ? "page" : undefined })}
            >
              <View className={`h-[30px] w-[60px] items-center justify-center rounded-full ${isHere ? "bg-tint" : ""}`}>
                <Icon name={isHere ? iconOn : icon} size={22} tone={isHere ? "onTint" : "quiet"} />
              </View>
              <Text kind="small" tone={isHere ? "text" : "quiet"} className={isHere ? "font-semibold" : "font-medium"}>
                {label}
              </Text>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
