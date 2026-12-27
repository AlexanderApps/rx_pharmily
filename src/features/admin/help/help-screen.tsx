import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { ASKED, ASKED_TYPES, type AskedType } from "@/features/help/words";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import type { IconName } from "@/shared/ui/icon";
import { IconTile, type TileTone } from "@/shared/ui/icon-tile";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatShortDate } from "@/shared/utils/format-date";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "../after";
import { ADMIN_HUB } from "../pages";
import { QueueFoot } from "../queue-foot";
import { fetchHelp, helpAdminHref, helpAdminKeys, type HelpItem } from "./api";
import { useHelpRecord } from "./use-help-record";

type Params = { id?: string; type?: string };
type Shown = AskedType | "all";

const LIST = "/admin/help" as Href;
const TITLE = "Questions and reports";

const VIEWS: { value: Shown; label: string }[] = [
  { value: "all", label: "All" },
  ...ASKED_TYPES.map((value) => ({ value, label: ASKED[value].tab })),
];

const TILES: Record<AskedType, { icon: IconName; tone: TileTone }> = {
  question: { icon: "pill", tone: "link" },
  advice: { icon: "account-tie-outline", tone: "purple" },
  report: { icon: "flag-outline", tone: "amber" },
};

const typeNamed = (value: string | undefined) => ASKED_TYPES.find((type) => type === value);

/** /admin/help is the list on a phone. /admin/help/record is one of them, with the list beside it on a PC. */
export function HelpScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, type } = useLocalSearchParams<Params>();
  if (!isPhone && !isOnRecord) return <Redirect href={helpAdminHref()} />;
  if (isPhone && isOnRecord && !(id && typeNamed(type))) return <Redirect href={LIST} />;
  return <HelpList isOnRecord={isOnRecord} />;
}

function HelpList({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const { id, type: typed } = useLocalSearchParams<Params>();
  const [shown, setShown] = useState<Shown>("all");
  const [isDone, setIsDone] = useState(false);
  const only = shown === "all" ? null : shown;
  const key = helpAdminKeys.list(only, isDone);
  const list = usePagedList(key, (cursor, signal) => fetchHelp(only, isDone, cursor, signal));

  const named = typeNamed(typed);
  const open = id && named ? { type: named, id } : isPhone ? undefined : list.items[0];
  const isOpen = (item: HelpItem) => item.id === open?.id;
  const show = (next: () => void) => {
    next();
    if (!isPhone) router.setParams({ type: undefined, id: undefined });
  };
  const showNext = () => {
    const next = nextAfter(list.items, isOpen);
    if (!isDone) takeOut<HelpItem>(client, key, isOpen);
    if (next || !isPhone) router.setParams({ type: next?.type, id: next?.id });
    else router.dismissTo(LIST);
  };
  const { record, state } = useHelpRecord(open?.type, open?.id, {
    onStay: () => router.setParams({ type: open?.type, id: open?.id }),
    onDone: showNext,
  });
  const empty: StateViewProps = isDone
    ? { icon: "archive-outline", title: "Nothing was answered yet", text: "What was answered or closed shows here." }
    : { icon: "check-all", tone: "blue", title: "Nobody is waiting", text: "Questions, requests for advice and reports show here." };
  return (
    <ListAndRecord
      page={{
        title: TITLE,
        subtitle: !isDone && list.items.length ? `${list.items.length} waiting` : undefined,
        back: isPhone && isOnRecord ? { label: TITLE, href: LIST } : ADMIN_HUB,
      }}
      listLabel={TITLE}
      listHeader={<ViewTabs label="Show" views={VIEWS} value={shown} onChange={(value) => show(() => setShown(value))} isTight />}
      list={
        <View className="flex-1">
          <PagedListView
            list={list}
            keyOf={(item) => `${item.type} ${item.id}`}
            empty={empty}
            renderItem={(item) => (
              <ListRow
                lead={<IconTile {...TILES[item.type]} />}
                top={ASKED[item.type].label}
                end={isDone ? formatShortDate(item.createdAt) : waitingFor(item.createdAt)}
                title={item.title}
                note={item.type === "advice" ? [item.person, !isDone && item.status === "accepted" ? "wrote back" : null].filter(Boolean).join(" · ") : item.note}
                tag={isDone ? <Tag {...statusWord(item.type, item.status)} /> : undefined}
                isSelected={isOpen(item)}
                href={helpAdminHref(item.type, item.id)}
              />
            )}
          />
          <QueueFoot isDone={isDone} seeDone="See answered" onChange={() => show(() => setIsDone(!isDone))} />
        </View>
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={empty}
    />
  );
}
