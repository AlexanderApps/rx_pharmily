import { Link, usePathname } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Logo } from "@/shared/ui/logo";
import { Text } from "@/shared/ui/text";
import { webProps } from "@/shared/ui/web-props";
import { useFrame } from "./frame-context";
import { currentHref, type NavItem } from "./nav";
import { useSidebar } from "./sidebar-store";
import { useLayout } from "./use-layout";

/** 224 px with names, or 64 px with icons only. Always icons under 1280 px, where space is short. */
export function Sidebar() {
  const { nav, links } = useFrame();
  const pathname = usePathname();
  const isTablet = useLayout() === "tablet";
  const { isClosed, toggle } = useSidebar();
  const isSmall = isTablet || isClosed;
  const current = currentHref(nav, pathname, String(links.home));

  return (
    <View role="navigation" aria-label="Main" className={`border-r border-line bg-surface ${isSmall ? "w-16" : "w-56"}`}>
      <Link href={links.home} asChild>
        <Pressable
          role="link"
          aria-label="RxPharmily, home"
          className={`h-16 flex-row items-center gap-3 ${isSmall ? "justify-center" : "pl-[19px]"}`}
        >
          <Logo size={36} />
          {isSmall ? null : <Text className="!text-[16px] font-bold">RxPharmily</Text>}
        </Pressable>
      </Link>
      <ScrollView className="flex-1" contentContainerClassName="px-3 pb-3">
        {nav.map((group, index) => (
          <View key={group.label ?? "top"} role="group" aria-label={group.label} className="gap-0.5">
            {isSmall ? (
              index ? <View className="mx-2 my-2 h-px bg-line" /> : null
            ) : group.label ? (
              <Text kind="small" tone="faint" className="px-2.5 pb-1.5 pt-4 font-medium">
                {group.label}
              </Text>
            ) : null}
            {group.items.map((item) => (
              <SidebarItem key={item.label} {...item} isHere={String(item.href) === current} isSmall={isSmall} />
            ))}
          </View>
        ))}
      </ScrollView>
      {isTablet ? null : (
        <View className="p-3">
          <Pressable
            role="button"
            aria-label={isSmall ? "Show names" : "Collapse"}
            aria-expanded={!isSmall}
            onPress={toggle}
            className={`h-[34px] flex-row items-center gap-2.5 rounded-md hover:bg-sunken ${isSmall ? "justify-center" : "px-2.5"}`}
            {...webProps({ dataSet: { tip: isSmall ? "Show names" : undefined, side: "right" } })}
          >
            <Icon name={isSmall ? "chevron-double-right" : "chevron-double-left"} size={18} />
            {isSmall ? null : (
              <Text tone="quiet" className="font-medium">
                Collapse
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

function SidebarItem({ label, icon, href, count, countNote, isHere, isSmall }: NavItem & { isHere: boolean; isSmall: boolean }) {
  const note = count ? countNote : undefined;
  return (
    <Link href={href} asChild>
      <Pressable
        role="link"
        aria-label={note ? `${label}, ${note}` : label}
        className={`h-[34px] flex-row items-center gap-2.5 rounded-md ${isSmall ? "justify-center" : "px-2.5"} ${isHere ? "bg-tint" : "hover:bg-sunken active:bg-press"}`}
        {...webProps({
          "aria-current": isHere ? "page" : undefined,
          dataSet: { tip: isSmall ? [label, note].filter(Boolean).join(": ") : note, side: "right" },
        })}
      >
        <View>
          <Icon name={icon} size={18} tone={isHere ? "onTint" : "quiet"} />
          {isSmall && count ? <View className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-primary" /> : null}
        </View>
        {isSmall ? null : (
          <>
            <Text
              tone={isHere ? "onTint" : "quiet"}
              numberOfLines={1}
              className={`mr-auto shrink ${isHere ? "font-semibold" : "font-medium"}`}
            >
              {label}
            </Text>
            {count ? (
              <Text kind="small" className="font-semibold tabular-nums">
                {count > 99 ? "99+" : count}
              </Text>
            ) : null}
          </>
        )}
      </Pressable>
    </Link>
  );
}
