import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { refreshPlaces } from "@/features/facilities/place";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { IconTile } from "@/shared/ui/icon-tile";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatShortDate } from "@/shared/utils/format-date";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "../after";
import { ADMIN_HUB } from "../pages";
import { fetchRequests, requestHref, requestKeys, type RequestItem } from "./api";
import { KINDS, requestKind, type RequestGroup } from "./kinds";
import { useRequestRecord } from "./use-request-record";

type Params = { id?: string; kind?: string };
type Shown = RequestGroup | "all";

const LIST = "/admin/facilities" as Href;

const VIEWS: { value: Shown; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "joining", label: "Joining" },
  { value: "change", label: "Changes" },
  { value: "owner", label: "Owner" },
];

/** /admin/facilities is the list on a phone. /admin/facilities/record is one request, with the list beside it on a PC. */
export function RequestsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, kind } = useLocalSearchParams<Params>();
  if (!isPhone && !isOnRecord) return <Redirect href={requestHref()} />;
  if (isPhone && isOnRecord && !(id && requestKind(kind))) return <Redirect href={LIST} />;
  return <RequestList isOnRecord={isOnRecord} />;
}

function RequestList({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const { id, kind: typed } = useLocalSearchParams<Params>();
  const [shown, setShown] = useState<Shown>("all");
  const [isDone, setIsDone] = useState(false);
  const group = shown === "all" ? null : shown;
  const key = requestKeys.list(group, isDone);
  const list = usePagedList(key, (cursor, signal) => fetchRequests(group, isDone, cursor, signal));

  const named = requestKind(typed);
  const open = id && named ? { kind: named, id } : isPhone ? undefined : list.items[0];
  const isOpen = (item: RequestItem) => item.id === open?.id;
  const show = (next: () => void) => {
    next();
    if (!isPhone) router.setParams({ kind: undefined, id: undefined });
  };

  const showNext = () => {
    const next = nextAfter(list.items, isOpen);
    if (!isDone) takeOut<RequestItem>(client, key, isOpen);
    if (next || !isPhone) router.setParams({ kind: next?.kind, id: next?.id });
    else router.dismissTo(LIST);
    // The place itself is different now, wherever it is shown.
    void refreshPlaces(client);
  };
  const { record, state } = useRequestRecord(open?.kind, open?.id, showNext);
  const empty: StateViewProps = isDone
    ? { icon: "archive-outline", title: "Nothing was decided yet", text: "What you approve or reject shows here." }
    : { icon: "check-all", tone: "blue", title: "Nothing is waiting", text: "New facilities, people who join, changes and owners show here." };
  return (
    <ListAndRecord
      page={{
        title: "Facilities",
        subtitle: !isDone && list.items.length ? `${list.items.length} waiting` : undefined,
        back: isPhone && isOnRecord ? { label: "Facilities", href: LIST } : ADMIN_HUB,
      }}
      listLabel="Requests"
      listHeader={<ViewTabs label="Show" views={VIEWS} value={shown} onChange={(value) => show(() => setShown(value))} isTight />}
      list={
        <View className="flex-1">
          <PagedListView
            list={list}
            keyOf={(item) => `${item.kind} ${item.id}`}
            empty={empty}
            renderItem={(item) => (
              <ListRow
                lead={<IconTile icon={KINDS[item.kind].icon} tone={KINDS[item.kind].tone} />}
                top={KINDS[item.kind].label}
                end={isDone ? formatShortDate(item.createdAt) : waitingFor(item.createdAt)}
                title={item.title}
                note={item.note}
                tag={isDone ? <Tag {...statusWord("request", item.status === "merged" ? "approved" : item.status)} /> : undefined}
                isSelected={isOpen(item)}
                href={requestHref(item.kind, item.id)}
              />
            )}
          />
          <View className="flex-row items-center gap-3 border-t border-line px-4 py-2.5">
            <Text kind="help" tone="faint" className="min-w-0 flex-1">
              {isDone ? "Decided, the latest first." : "After each decision, the next one opens."}
            </Text>
            <Button kind="link" label={isDone ? "See what waits" : "See decided"} onPress={() => show(() => setIsDone(!isDone))} />
          </View>
        </View>
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={empty}
    />
  );
}
