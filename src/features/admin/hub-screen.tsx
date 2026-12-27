import type { Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Icon, type IconName } from "@/shared/ui/icon";
import { IconTile } from "@/shared/ui/icon-tile";
import { MenuGroup } from "@/shared/ui/menu-group";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { waitingFor } from "@/shared/utils/time-ago";
import { CARE_PAGES, QUEUE_PAGES, SUPERADMIN_PAGES } from "./pages";
import { inOrder, useAllQueues, type Queue, type QueueName } from "./queues";

/** Where someone waits for an admin, and everything they look after. */
export function HubScreen() {
  const { isSuperadmin } = useMe();
  const layout = useLayout();
  const isPhone = layout === "phone";
  const { queues, error, refetch } = useAllQueues();
  const shown = queues ? inOrder(queues).filter(([name]) => isSuperadmin || !QUEUE_PAGES[name].isSuperadminOnly) : [];
  const total = shown.reduce((sum, [, { count }]) => sum + count, 0);
  return (
    <Page
      title="Admin hub"
      subtitle={queues ? (total ? `${total} waiting` : "Nothing is waiting") : undefined}
      back={isPhone ? { label: "Account", href: "/account" as Href } : undefined}
    >
      <ScrollView contentContainerClassName="gap-5 p-4 pb-8 web:md:flex-row web:md:flex-wrap web:md:items-start web:md:gap-4 web:md:p-6">
        <View className="web:md:min-w-[420px] web:md:max-w-[1000px] web:md:flex-[3]">
          {queues ? (
            <MenuGroup title="Waiting for an admin">
              {shown.map(([name, queue]) => (
                <QueueRow key={name} name={name} queue={queue} />
              ))}
            </MenuGroup>
          ) : error ? (
            <ErrorView error={toAppError(error)} onRetry={refetch} />
          ) : (
            <RowsSkeleton hasTile />
          )}
        </View>
        <View className={`gap-5 web:md:gap-4 ${layout === "tablet" ? "web:md:w-full" : "web:md:min-w-[330px] web:md:max-w-[420px] web:md:flex-1"}`}>
          <MenuGroup title="Look after">
            {CARE_PAGES.map((page) => (
              <PageRow key={page.path} {...page} />
            ))}
          </MenuGroup>
          {isSuperadmin ? (
            <MenuGroup title="Superadmins only">
              {SUPERADMIN_PAGES.map((page) => (
                <PageRow key={page.path} {...page} />
              ))}
            </MenuGroup>
          ) : null}
        </View>
      </ScrollView>
    </Page>
  );
}

function QueueRow({ name, queue: { count, oldest } }: { name: QueueName; queue: Queue }) {
  const { label, icon, tone, path, note } = QUEUE_PAGES[name];
  const wait = oldest ? waitingFor(oldest) : null;
  const isLong = !!wait && /day/.test(wait);
  return (
    <Tappable
      href={path as Href}
      label={count ? `${label}, ${count} waiting, the oldest for ${wait}` : `${label}, nothing waiting`}
      className="min-h-[66px] flex-row items-center gap-3.5 px-3.5 py-2 web:md:min-h-14 web:md:px-[18px]"
      tapClassName="hover:bg-sunken active:bg-sunken"
    >
      <IconTile icon={icon} tone={count ? tone : "grey"} />
      <View className="min-w-0 flex-1">
        <Text kind="strong" numberOfLines={1}>
          {label}
        </Text>
        <Text kind="help" tone={isLong ? "amber" : "faint"} numberOfLines={1} className={`web:md:hidden ${isLong ? "font-semibold" : ""}`}>
          {wait ? `Oldest: ${wait}` : "Nothing waiting"}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={1} className="hidden web:md:flex">
          {note}
        </Text>
      </View>
      <Text kind="help" tone={isLong ? "amber" : "faint"} className={`hidden w-[110px] web:md:flex ${isLong ? "font-semibold" : ""}`}>
        {wait ?? "Nothing waiting"}
      </Text>
      <View className="min-w-7 items-center">
        {count ? (
          <View className="min-w-7 items-center rounded-full bg-tint px-2 py-[3px]">
            <Text kind="help" tone="onTint" className="font-semibold tabular-nums">
              {count}
            </Text>
          </View>
        ) : null}
      </View>
      <Icon name="chevron-right" size={20} tone="faint" />
    </Tappable>
  );
}

function PageRow({ label, icon, note, path }: { label: string; icon: IconName; note: string; path: string }) {
  return (
    <Tappable
      href={path as Href}
      label={`${label}. ${note}`}
      className="min-h-[60px] flex-row items-center gap-3 px-3.5 py-2 web:md:min-h-[52px]"
      tapClassName="hover:bg-sunken active:bg-sunken"
    >
      <Icon name={icon} size={22} />
      <View className="min-w-0 flex-1">
        <Text kind="strong" numberOfLines={1}>
          {label}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={1}>
          {note}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} tone="faint" />
    </Tappable>
  );
}
