import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { IconButton } from "@/shared/ui/icon-button";
import { MenuButton } from "@/shared/ui/menu-button";
import { Text } from "@/shared/ui/text";
import { useFrame } from "./frame-context";
import { phonePlace, toMenuItem, type PageInfo } from "./page-info";

/** Back to where the person came from, or to the page above when they came by a link. */
export function goBack(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function PhoneHeader({ title, subtitle, back, actions = [], isTab, children }: PageInfo & { isTab: boolean; children?: ReactNode }) {
  const { links, notices, unreadChats } = useFrame();

  if (isTab) {
    return (
      <View className="flex-row items-center border-b border-line pb-3 pl-4 pr-2 pt-2.5">
        <View className="min-w-0 flex-1">
          <Text role="heading" aria-level={1} className="!text-[24px] font-bold !leading-[30px]">
            {title}
          </Text>
          {subtitle ? <Text kind="bare" className="text-[14px] leading-[19px]" tone="faint">{subtitle}</Text> : null}
        </View>
        <IconButton
          icon="bell-outline"
          label="Notifications"
          badge={notices.newCount ? "dot" : undefined}
          onPress={() => router.push(links.notices)}
        />
        <IconButton
          icon="chat-outline"
          label="Chat"
          badge={unreadChats ? "dot" : undefined}
          onPress={() => router.push(links.chat)}
        />
      </View>
    );
  }

  const own = actions.filter((action) => phonePlace(action) === "header");
  const isFull = own.length > 2 || own.some((action) => action.kind === "menu");
  // At most two buttons: one icon stays out, and the rest goes under the dots.
  const first = isFull ? own.find((action) => action.kind === "icon") : undefined;
  const shown = isFull ? (first ? [first] : []) : own;
  const hidden = own.filter((action) => !shown.includes(action));
  return (
    <View className="min-h-14 flex-row items-center gap-1 border-b border-line py-1 pl-1 pr-2">
      <IconButton icon="arrow-left" label="Back" isStrong onPress={() => goBack(back?.href ?? links.home)} />
      {children ? (
        <View className="min-w-0 flex-1 py-1 pr-1">{children}</View>
      ) : (
        <>
          <View className="min-w-0 flex-1">
            <Text role="heading" aria-level={1} numberOfLines={1} className="!text-[18px] font-bold !leading-6">
              {title}
            </Text>
            {subtitle ? (
              <Text kind="help" tone="faint" numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {shown.map(({ label, icon, onPress, isOn }) => (
            <IconButton key={label} icon={icon} label={label} onPress={onPress} isOn={isOn} />
          ))}
          {hidden.length ? <MenuButton label={title} items={hidden.map(toMenuItem)} /> : null}
        </>
      )}
    </View>
  );
}
