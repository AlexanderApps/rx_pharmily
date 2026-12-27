import { router, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { MARKETPLACE_APPS, TOOL_APPS } from "@/features/account/apps";
import { VerificationBanner } from "@/features/account/verification-banner";
import { AdCard } from "@/features/ads/ad-card";
import { useLiveAds, type LiveAd } from "@/features/ads/live-ads";
import { can, canSee, useMe } from "@/features/auth/me";
import { useMine } from "@/features/auth/mine";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Shortcut } from "@/shared/ui/app-grid";
import { AppLabel } from "@/shared/ui/app-label";
import type { FactProps } from "@/shared/ui/fact";
import { Icon } from "@/shared/ui/icon";
import { MarketCard } from "@/shared/ui/market-card";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { timeAgo } from "@/shared/utils/time-ago";
import { AdsBar } from "./ads-bar";
import { CommunityCard } from "./community-card";
import { fetchMarket, MARKET_SECTIONS, marketKey, type MarketApp, type MarketEntry } from "./market";
import { MarketTable } from "./market-table";
import { useWaitingForMe } from "./waiting";
import { WaitingLine } from "./waiting-line";
import { withAds } from "./with-ads";

type Shown = MarketApp | "all";

/** What others in the network need, with the live ads. */
export function HomeScreen() {
  return useLayout() === "phone" ? <PhoneHome /> : <PcHome />;
}

function useMarket(shown: Shown) {
  const me = useMe();
  const mine = useMine();
  const sections = MARKET_SECTIONS.filter(({ feature }) => me.features.includes(feature));
  const apps = sections.map(({ app }) => app).filter((app) => shown === "all" || app === shown);
  const list = usePagedList(marketKey(mine, apps), (cursor, signal) => fetchMarket(apps, mine, cursor, signal), {
    enabled: apps.length > 0,
  });
  const empty: StateViewProps = sections.length
    ? { icon: "storefront-outline", title: "Nothing open right now", text: "New requests, donations and jobs show here as they come in." }
    : {
        icon: "storefront-outline",
        tone: "blue",
        title: "The marketplace shows here",
        text: "You see requests, donations and jobs from other facilities once you are verified.",
      };
  return { sections, list, empty };
}

function PhoneHome() {
  const me = useMe();
  const { links } = useFrame();
  const waiting = useWaitingForMe();
  const { ads } = useLiveAds();
  const { list, empty } = useMarket("all");
  const shortcuts = [...MARKETPLACE_APPS, ...TOOL_APPS].filter((app) => canSee(me, app.feature)).slice(0, 5);
  return (
    <Page isTab title="RxPharmily" subtitle="What's happening in your network">
      <PagedListView
        list={{ ...list, items: withAds(list.items, ads, list.hasMore) }}
        count={list.items.length}
        keyOf={({ entry, ad }) => (ad ? `ad ${ad.id}` : `${entry.app} ${entry.id}`)}
        empty={empty}
        header={
          <View className="-mx-4 gap-4 border-b border-line px-4 pb-4 pt-4">
            <Pressable
              role="button"
              onPress={() => router.push(links.search)}
              className="min-h-12 flex-row items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 active:bg-sunken"
            >
              <Icon name="magnify" size={20} tone="faint" />
              <Text tone="faint">Search RxPharmily</Text>
            </Pressable>
            <View className="flex-row justify-between">
              {shortcuts.map(({ feature, ...app }) => (
                <Shortcut key={feature} {...app} />
              ))}
            </View>
            <VerificationBanner />
            <WaitingLine waiting={waiting} />
          </View>
        }
        renderItem={({ entry, ad }) =>
          ad ? (
            <AdInFeed ad={ad} />
          ) : (
            <MarketCard
              app={entry.app}
              title={entry.title}
              place={[entry.who, entry.place].filter(Boolean).join(", ")}
              facts={factsOf(entry)}
              age={timeAgo(entry.createdAt)}
              href={entry.href}
            />
          )
        }
      />
    </Page>
  );
}

/** Its label says that it is an ad, the way the others say what they are. */
function AdInFeed({ ad }: { ad: LiveAd }) {
  return (
    <View className="pt-2.5">
      <AdCard
        ad={ad}
        tag={ad.isFeatured ? <Tag label="Featured" tone="blue" icon="star-outline" /> : undefined}
        note={ad.advertiser}
        foot={ad.text}
        href={`/ads/record?id=${ad.id}` as Href}
      />
      <View className="pointer-events-none absolute left-3.5 top-0">
        <AppLabel app="ad" />
      </View>
    </View>
  );
}

const factsOf = ({ note, noteIcon, closes }: MarketEntry): FactProps[] => [
  ...(note ? [{ icon: noteIcon, label: note }] : []),
  ...(closes ? [{ icon: "clock-outline", label: closes.end, isSoon: closes.isSoon } satisfies FactProps] : []),
];

function PcHome() {
  const me = useMe();
  const isTablet = useLayout() === "tablet";
  const [shown, setShown] = useState<Shown>("all");
  const { sections, list, empty } = useMarket(shown);
  return (
    <Page
      isTab
      title="Home"
      actions={
        can(me, "rxrfq.create")
          ? [{ label: "New RxRFQ", icon: "plus", kind: "main", hasIcon: true, onPress: () => router.push("/rfqs/new" as Href) }]
          : undefined
      }
    >
      <View className="min-h-0 flex-1 gap-4 p-6 pt-5">
        <VerificationBanner />
        <AdsBar />
        <View className="min-h-0 flex-1 flex-row gap-4">
          <View className="min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-surface">
            <View className="min-h-[50px] flex-row items-center gap-3 py-2 pl-[18px] pr-3">
              <Text kind="strong" role="heading" aria-level={2} numberOfLines={1} className="mr-auto shrink">
                Open in the marketplace
              </Text>
              {sections.length > 1 ? (
                <ViewTabs
                  label="Section"
                  views={[{ value: "all", label: "All" }, ...sections.map(({ app, label }) => ({ value: app, label }))]}
                  value={shown}
                  onChange={setShown}
                />
              ) : null}
            </View>
            <MarketTable key={shown} list={list} empty={empty} />
          </View>
          {!isTablet && can(me, "posts.view") ? <CommunityCard /> : null}
        </View>
      </View>
    </Page>
  );
}
