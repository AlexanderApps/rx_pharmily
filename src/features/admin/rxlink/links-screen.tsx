import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import type { RxLinkImageType } from "@/features/rxlink/types/rxlink.types";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import type { IconName } from "@/shared/ui/icon";
import { IconTile, type TileTone } from "@/shared/ui/icon-tile";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatShortDate } from "@/shared/utils/format-date";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "../after";
import { ADMIN_HUB } from "../pages";
import { fetchLinks, linkAdminHref, linkAdminKeys, type LinkItem, type LinkView } from "./api";
import { useLinkCaseRecord } from "./use-link-case-record";

const LIST = "/admin/rxlink" as Href;
const TITLE = "RxLink requests";

const VIEWS: { value: LinkView; label: string }[] = [
  { value: "waiting", label: "Waiting" },
  { value: "answered", label: "Answered" },
  { value: "closed", label: "Closed" },
];

// The photos hold health details, so the list doesn't show them.
const TILES: Record<RxLinkImageType, { icon: IconName; tone: TileTone }> = {
  prescription: { icon: "file-document-edit-outline", tone: "link" },
  medication: { icon: "package-variant-closed", tone: "amber" },
};

const EMPTY: Record<LinkView, StateViewProps> = {
  waiting: { icon: "check-all", tone: "blue", title: "Nobody is waiting", text: "People who look for a medicine show here." },
  answered: { icon: "message-text-outline", title: "Nothing here", text: "Requests that wait for the person to write back." },
  closed: { icon: "archive-outline", title: "Nothing was closed yet", text: "Requests that are done show here." },
};

/** /admin/rxlink is the list on a phone. /admin/rxlink/record is one request, with the list beside it on a PC. */
export function LinksScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!isPhone && !isOnRecord) return <Redirect href={linkAdminHref()} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={LIST} />;
  return <LinkList isOnRecord={isOnRecord} />;
}

function LinkList({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const { id: asked } = useLocalSearchParams<{ id?: string }>();
  const [view, setView] = useState<LinkView>("waiting");
  const key = linkAdminKeys.list(view);
  const list = usePagedList(key, (cursor, signal) => fetchLinks(view, cursor, signal));
  const id = asked ?? (isPhone ? undefined : list.items[0]?.id);
  const isOpen = (item: LinkItem) => item.id === id;
  const isWaiting = view === "waiting";

  const showNext = () => {
    const next = nextAfter(list.items, isOpen);
    takeOut<LinkItem>(client, key, isOpen);
    if (next || !isPhone) router.setParams({ id: next?.id });
    else router.dismissTo(LIST);
  };
  const { record, state } = useLinkCaseRecord(id, { onStay: () => router.setParams({ id }), onDone: showNext });
  return (
    <ListAndRecord
      page={{
        title: TITLE,
        subtitle: isWaiting && list.items.length ? `${list.items.length} waiting` : undefined,
        back: isPhone && isOnRecord ? { label: TITLE, href: LIST } : ADMIN_HUB,
      }}
      listLabel="Requests"
      listHeader={
        <ViewTabs
          label="Show"
          views={VIEWS}
          value={view}
          onChange={(value) => {
            setView(value);
            if (!isPhone) router.setParams({ id: undefined });
          }}
        />
      }
      list={
        <PagedListView
          list={list}
          keyOf={(item) => item.id}
          empty={EMPTY[view]}
          renderItem={(item) => (
            <ListRow
              lead={<IconTile {...TILES[item.kind]} />}
              top={item.code}
              end={isWaiting ? waitingFor(item.since) : formatShortDate(item.since)}
              title={item.title}
              note={item.note}
              tag={isWaiting ? undefined : <StatusTag of="rxlink" value={item.status} />}
              isSelected={isOpen(item)}
              href={linkAdminHref(item.id)}
            />
          )}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={EMPTY[view]}
    />
  );
}
