import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { adKeys } from "@/features/ads/api";
import { AD_CATEGORIES } from "@/features/ads/plans";
import type { AdCategory } from "@/features/ads/types/ads.types";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import type { IconName } from "@/shared/ui/icon";
import { IconTile } from "@/shared/ui/icon-tile";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import type { StateViewProps } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatShortDate } from "@/shared/utils/format-date";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "../after";
import { ADMIN_HUB } from "../pages";
import { adAdminHref, adAdminKeys, fetchAdminAds, type AdItem, type AdView } from "./api";
import { useAdRecord } from "./use-ad-record";

const LIST = "/admin/ads" as Href;

const VIEWS: { value: AdView; label: string }[] = [
  { value: "waiting", label: "Waiting" },
  { value: "live", label: "Live" },
  { value: "reported", label: "Reported" },
  { value: "all", label: "All" },
];

const ICONS: Record<AdCategory, IconName> = {
  medication: "pill",
  "medical-device": "stethoscope",
  service: "handshake-outline",
  equipment: "fridge-outline",
  other: "bullhorn-outline",
};

const EMPTY: Record<AdView, StateViewProps> = {
  waiting: { icon: "check-all", tone: "blue", title: "Nothing is waiting", text: "Ads that are paid, and ones that were reported, show here." },
  live: { icon: "bullhorn-outline", title: "No live ads", text: "An ad shows here once it is approved." },
  reported: { icon: "flag-outline", title: "Nothing was reported", text: "People can report an ad they don’t trust." },
  all: { icon: "bullhorn-outline", title: "No ads yet", text: "Everything that was sent shows here." },
};
const NOT_FOUND: StateViewProps = { icon: "file-search-outline", title: "Nothing found", text: "Try another word from the ad." };

/** /admin/ads is the list on a phone. /admin/ads/record is one ad, with the list beside it on a PC. */
export function AdsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!isPhone && !isOnRecord) return <Redirect href={adAdminHref()} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={LIST} />;
  return <AdList isOnRecord={isOnRecord} />;
}

function AdList({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const { id: asked } = useLocalSearchParams<{ id?: string }>();
  const [view, setView] = useState<AdView>("waiting");
  const [typed, setTyped] = useState("");
  const isQueue = view === "waiting" || view === "reported";
  const text = useDebounced(isQueue ? "" : typed.trim(), 300);
  const key = adAdminKeys.list(view, text);
  const list = usePagedList(key, (cursor, signal) => fetchAdminAds(view, text, cursor, signal));
  const id = asked ?? (isPhone ? undefined : list.items[0]?.id);
  const isOpen = (item: AdItem) => item.id === id;

  const onDecided = () => {
    // The ad itself is different now, wherever it is shown.
    void client.invalidateQueries({ queryKey: adKeys.all });
    // One that was opened by its address isn't in the queue, so there is no next one.
    if (!isQueue || !list.items.some(isOpen)) return router.setParams({ id });
    const next = nextAfter(list.items, isOpen);
    takeOut<AdItem>(client, key, isOpen);
    if (next || !isPhone) router.setParams({ id: next?.id });
    else router.dismissTo(LIST);
  };
  const { record, state } = useAdRecord(id, onDecided);
  const reported = list.items.filter(({ reportCount }) => reportCount).length;
  const toApprove = list.items.length - reported;
  const waiting = [toApprove ? `${toApprove} to approve` : null, reported ? `${reported} reported` : null].filter(Boolean).join(", ");
  const empty = text ? NOT_FOUND : EMPTY[view];
  return (
    <ListAndRecord
      page={{
        title: "Ads",
        subtitle: (view === "waiting" && waiting) || undefined,
        back: isPhone && isOnRecord ? { label: "Ads", href: LIST } : ADMIN_HUB,
      }}
      listLabel="Ads"
      listHeader={
        <>
          <ViewTabs
            label="Show"
            views={VIEWS}
            value={view}
            onChange={(value) => {
              setView(value);
              if (!isPhone) router.setParams({ id: undefined });
            }}
          />
          {isQueue ? null : <SearchField label="Search ads" value={typed} onChange={setTyped} />}
        </>
      }
      list={
        <PagedListView
          list={list}
          keyOf={(item) => item.id}
          empty={empty}
          renderItem={(item) => (
            <ListRow
              lead={item.reportCount ? <IconTile icon="flag-outline" tone="red" /> : <IconTile icon={ICONS[item.category] ?? "bullhorn-outline"} tone="ad" />}
              top={AD_CATEGORIES[item.category]}
              end={isQueue ? waitingFor(item.since) : formatShortDate(item.since)}
              title={item.title}
              note={item.reportCount ? `Reported by ${item.reportCount === 1 ? "1 person" : `${item.reportCount} people`}` : item.advertiser}
              tag={isQueue ? undefined : <StatusTag of="ad" value={item.status} />}
              isSelected={isOpen(item)}
              href={adAdminHref(item.id)}
            />
          )}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={empty}
    />
  );
}
