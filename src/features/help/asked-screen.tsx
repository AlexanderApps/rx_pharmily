import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { usePagedList, type PagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { timeAgoLabel } from "@/shared/utils/time-ago";
import { askedHref, fetchAsked, helpKeys, type AskedItem } from "./api";
import { AskDialog, askedType } from "./ask";
import { useWays } from "./help-screen";
import { useAskedRecord } from "./use-asked-record";
import { ASKED, ASKED_TYPES, type AskedType } from "./words";

type Params = { id?: string; type?: string; ask?: string };
type Shown = AskedType | "all";

const VIEWS: { value: Shown; label: string }[] = [
  { value: "all", label: "All" },
  ...ASKED_TYPES.map((value) => ({ value, label: ASKED[value].tab })),
];

/** /help/asked is the list on a phone. /help/record is one of them, with the list beside it on a PC. */
export function AskedScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, type } = useLocalSearchParams<Params>();
  if (!isPhone && !isOnRecord) return <Redirect href={askedHref()} />;
  if (isPhone && isOnRecord && !(id && askedType(type))) return <Redirect href={"/help/asked" as Href} />;
  return (
    <FeatureGate feature="RxHelp" title="RxHelp">
      <AskedList isOnRecord={isOnRecord} />
    </FeatureGate>
  );
}

function AskedList({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id: userId } = useMe();
  const ways = useWays();
  const { id: askedId, type: typed, ask } = useLocalSearchParams<Params>();
  const [shown, setShown] = useState<Shown>("all");
  const only = shown === "all" ? null : shown;
  const list = usePagedList(helpKeys.list(userId, only), (cursor, signal) => fetchAsked(userId, only, cursor, signal));

  // Most people have a few. A PC opens the newest, instead of asking them to pick one.
  const named = askedType(typed);
  const [newest] = list.items;
  const open = askedId && named ? { type: named, id: askedId } : isPhone ? undefined : newest;

  const canAsk = ways.some(({ type }) => type === "question");
  const add = () => (isPhone ? router.push("/help/ask?type=question" as Href) : router.setParams({ ask: "question" }));
  const { record, state } = useAskedRecord(open?.type, open?.id, isPhone && canAsk ? add : undefined);
  const none: StateViewProps = {
    icon: "comment-question-outline",
    tone: "blue",
    title: only ? `No ${ASKED[only].tab.toLowerCase()} here` : "You haven't asked anything yet",
    text: "What you ask or report shows here, with the answer.",
  };
  return (
    <>
      <ListAndRecord
        page={{
          title: "What you asked",
          subtitle: isPhone ? "RxHelp" : undefined,
          back: { label: "RxHelp", href: "/help" as Href },
          actions: canAsk && !isPhone ? [{ label: ASKED.question.title, icon: "plus", hasIcon: true, kind: "main", onPress: add }] : undefined,
        }}
        listLabel="What you asked"
        listHeader={<ViewTabs label="Show" views={VIEWS} value={shown} onChange={setShown} />}
        list={<Rows list={list} open={open} empty={none} />}
        record={record}
        recordState={state}
        isOnRecord={isOnRecord}
        nothingPicked={none}
      />
      {isPhone ? null : <AskDialog type={canAsk ? askedType(ask) : undefined} onClose={() => router.setParams({ ask: undefined })} />}
    </>
  );
}

interface RowsProps {
  list: PagedList<AskedItem>;
  open?: { type: AskedType; id: string };
  empty: StateViewProps;
}

function Rows({ list, open, empty }: RowsProps) {
  return (
    <PagedListView
      list={list}
      keyOf={(item) => `${item.type} ${item.id}`}
      empty={empty}
      renderItem={(item) => (
        <ListRow
          top={`${ASKED[item.type].label} · ${timeAgoLabel(item.createdAt)}`}
          title={item.title}
          note={item.note}
          tag={<Tag {...statusWord(item.type, item.status)} />}
          isSelected={item.id === open?.id}
          href={askedHref(item.type, item.id)}
        />
      )}
    />
  );
}
