import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { IconTile } from "@/shared/ui/icon-tile";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { formatShortDate } from "@/shared/utils/format-date";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "../after";
import { ADMIN_HUB } from "../pages";
import { QueueFoot } from "../queue-foot";
import { fetchSuggestions, formularyAdminKeys, refreshFormulary, suggestionHref, type SuggestionItem } from "./api";
import { FormularyTabs } from "./formulary-tabs";
import { useSuggestionRecord } from "./use-suggestion-record";

const LIST = "/admin/formulary" as Href;

/** /admin/formulary is the list on a phone. /admin/formulary/record is one suggestion, with the list beside it on a PC. */
export function SuggestionsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!isPhone && !isOnRecord) return <Redirect href={suggestionHref()} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={LIST} />;
  return <Suggestions isOnRecord={isOnRecord} />;
}

function Suggestions({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const { id: asked } = useLocalSearchParams<{ id?: string }>();
  const [isDone, setIsDone] = useState(false);
  const key = formularyAdminKeys.suggestions(isDone);
  const list = usePagedList(key, (cursor, signal) => fetchSuggestions(isDone, cursor, signal));
  const id = asked ?? (isPhone ? undefined : list.items[0]?.id);
  const isOpen = (item: SuggestionItem) => item.id === id;

  const showNext = () => {
    const next = nextAfter(list.items, isOpen);
    if (!isDone) takeOut<SuggestionItem>(client, key, isOpen);
    if (next || !isPhone) router.setParams({ id: next?.id });
    else router.dismissTo(LIST);
    void refreshFormulary(client);
  };
  const { record, state } = useSuggestionRecord(id, showNext);
  const empty: StateViewProps = isDone
    ? { icon: "archive-outline", title: "Nothing was decided yet", text: "What you add or decline shows here." }
    : { icon: "check-all", tone: "blue", title: "Nothing is waiting", text: "Medicines that people miss in the formulary show here." };
  return (
    <ListAndRecord
      page={{
        title: "Formulary",
        subtitle: !isDone && list.items.length ? `${list.items.length} waiting` : undefined,
        back: isPhone && isOnRecord ? { label: "Formulary", href: LIST } : ADMIN_HUB,
      }}
      listLabel="Suggestions"
      listHeader={<FormularyTabs value="suggestions" />}
      list={
        <View className="flex-1">
          <PagedListView
            list={list}
            keyOf={(item) => item.id}
            empty={empty}
            renderItem={(item) => (
              <ListRow
                lead={<IconTile icon="pill" tone="blue" />}
                top={item.person}
                end={isDone ? formatShortDate(item.createdAt) : waitingFor(item.createdAt)}
                title={item.name}
                note={item.note}
                tag={isDone ? <StatusTag of="suggestion" value={item.status} /> : undefined}
                isSelected={isOpen(item)}
                href={suggestionHref(item.id)}
              />
            )}
          />
          <QueueFoot
            isDone={isDone}
            seeDone="See decided"
            onChange={() => {
              setIsDone(!isDone);
              if (!isPhone) router.setParams({ id: undefined });
            }}
          />
        </View>
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={empty}
    />
  );
}
