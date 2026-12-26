import { Link, router } from "expo-router";
import { Pressable, View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { MenuButton } from "@/shared/ui/menu-button";
import { Text } from "@/shared/ui/text";
import { webProps } from "@/shared/ui/web-props";
import { AccountMenu } from "./account-menu";
import { useFrame } from "./frame-context";
import { NoticesButton } from "./notices-button";
import { toMenuItem, type PageAction, type PageInfo } from "./page-info";
import { useSearchDialog } from "./search-dialog-store";
import { useLayout } from "./use-layout";

/** The only bar on a PC. Long titles shorten, buttons never do. */
export function TopBar({ title, subtitle, back, status, actions = [] }: PageInfo) {
  const { links, unreadChats } = useFrame();
  const openSearch = useSearchDialog((state) => state.open);
  const isNarrow = useLayout() === "tablet";

  // Under 1280 px only the page's main button stays out. A single extra one fits as it is.
  const menu = actions.filter((action) => action.kind === "menu");
  const extra = actions.filter((action) => action.kind !== "main" && action.kind !== "danger");
  const hidden = isNarrow && extra.length > 1 ? extra : menu;
  const shown = actions.filter((action) => !hidden.includes(action));

  return (
    <View role="banner" className="h-14 flex-row items-center gap-2 border-b border-line bg-surface pl-6 pr-6">
      <View className="mr-auto min-w-0 shrink flex-row items-center gap-1.5 pr-4">
        {back ? (
          <>
            <Link href={back.href} className="shrink-0 rounded-md hover:underline">
              <Text tone="quiet" className="!text-[16px] !leading-6">
                {back.label}
              </Text>
            </Link>
            <Icon name="chevron-right" size={18} tone="faint" />
          </>
        ) : null}
        <Text kind="section" role="heading" aria-level={1} numberOfLines={1} className="shrink">
          {title}
        </Text>
        {status ? <View className="shrink-0 pl-1.5">{status}</View> : null}
        {subtitle ? (
          <Text kind="help" tone="faint" numberOfLines={1} className="shrink-0 pl-1.5">
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View className="shrink-0 flex-row items-center gap-2">
        {hidden.length ? (
          <MenuButton label={title} items={hidden.map(toMenuItem)} />
        ) : null}
        {shown.map((action) => (
          <BarAction key={action.label} {...action} />
        ))}
        {isNarrow ? (
          <IconButton icon="magnify" label="Search (Ctrl K)" onPress={openSearch} />
        ) : (
          <Pressable
            role="button"
            aria-label="Search, Ctrl K"
            onPress={openSearch}
            className="h-9 w-[220px] flex-row items-center gap-2.5 rounded-lg border border-line bg-sunken pl-3 pr-1.5 hover:border-strong"
          >
            <Icon name="magnify" size={18} tone="faint" />
            <Text tone="faint" className="mr-auto">
              Search
            </Text>
            <View className="rounded-[5px] border border-line bg-surface px-1.5 py-0.5">
              <Text kind="small" tone="quiet">
                Ctrl K
              </Text>
            </View>
          </Pressable>
        )}
        <IconButton
          icon="chat-outline"
          label="Chat"
          badge={unreadChats || undefined}
          onPress={() => router.navigate(links.chat)}
        />
        <NoticesButton />
        <AccountMenu />
      </View>
    </View>
  );
}

function BarAction({ label, icon, kind = "outline", hasIcon, busyLabel, onPress, lockedReason, isOn }: PageAction) {
  if (kind === "icon") return <IconButton icon={icon} label={label} onPress={onPress} isOn={isOn} />;
  const button = (
    <Button
      kind={kind === "menu" ? "outline" : kind}
      label={label}
      busyLabel={busyLabel}
      icon={lockedReason ? "lock-outline" : hasIcon ? icon : undefined}
      onPress={onPress}
      isDisabled={!!lockedReason}
    />
  );
  if (!lockedReason) return button;
  // The reason, on hover or when reached with Tab. There is no room for it in the bar.
  return (
    <View
      role="note"
      aria-label={`${label} can't be used yet. ${lockedReason}`}
      className="rounded-lg"
      {...webProps({ tabIndex: 0, dataSet: { tip: lockedReason } })}
    >
      {button}
    </View>
  );
}
