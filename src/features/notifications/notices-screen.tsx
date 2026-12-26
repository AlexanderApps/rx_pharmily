import type { Href } from "expo-router";
import { View } from "react-native";
import { Page } from "@/shared/layout/page";
import { Banner } from "@/shared/ui/banner";
import { NoticeRow } from "@/shared/ui/notice-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { timeAgo } from "@/shared/utils/time-ago";
import { usePushOffer } from "./push";
import { useNotices } from "./use-notices";

export function NoticesScreen() {
  const { list, newCount, readOne, readAll } = useNotices();
  const { canOffer, turnOn } = usePushOffer();
  return (
    <Page
      title="Notifications"
      subtitle={newCount ? `${newCount} new` : undefined}
      back={{ label: "Home", href: "/" as Href }}
      actions={newCount ? [{ label: "Mark all read", icon: "check-all", onPress: readAll }] : []}
    >
      <View className="flex-1 web:md:w-full web:md:max-w-[760px] web:md:self-center web:md:border-x web:md:border-line web:md:bg-surface">
        {canOffer ? (
          <View className="p-4">
            <Banner
              tone="blue"
              icon="bell-ring-outline"
              title="Hear about new ones at once"
              text="Also when RxPharmily isn't open."
              action={{ label: "Turn on", onPress: () => void turnOn() }}
              isTall
            />
          </View>
        ) : null}
        <PagedListView
          list={list}
          keyOf={(notice) => notice.id}
          isFlat
          empty={{ icon: "bell-outline", title: "No notifications yet", text: "Quotes, claims and replies will show here." }}
          renderItem={({ id, body, createdAt, ...notice }) => (
            <NoticeRow
              {...notice}
              note={`${body} · ${timeAgo(createdAt)}`}
              onPress={notice.isNew ? () => readOne(id) : undefined}
            />
          )}
        />
      </View>
    </Page>
  );
}
