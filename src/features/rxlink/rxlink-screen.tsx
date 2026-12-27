import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { usePagedList, type PagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { timeAgoLabel } from "@/shared/utils/time-ago";
import { fetchMyRequests, linkHref, linkKeys, type LinkRequestItem } from "./api";
import { NewRequestDialog, WHAT_TO_SEND, WHAT_WE_DO } from "./new-request";
import { useLinkRecord } from "./use-link-record";

type Params = {
  id?: string;
  /** The dialog for a new one is open, on a PC. */
  new?: string;
};

/** /rxlink is the list on a phone. /rxlink/record is one request, with the list beside it on a PC. */
export function RxLinkScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<Params>();
  if (!isPhone && !isOnRecord) return <Redirect href={linkHref()} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={"/rxlink" as Href} />;
  return (
    <FeatureGate feature="RxLink" title="RxLink">
      <Requests isOnRecord={isOnRecord} />
    </FeatureGate>
  );
}

function Requests({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const me = useMe();
  const { id: asked, new: isAdding } = useLocalSearchParams<Params>();
  const list = usePagedList(linkKeys.list(me.id), (cursor, signal) => fetchMyRequests(me.id, cursor, signal));
  // Most people have a few. A PC opens the newest, instead of asking them to pick one.
  const id = asked ?? (isPhone ? undefined : list.items[0]?.id);
  const { record, state } = useLinkRecord(id);

  const add = () => (isPhone ? router.push("/rxlink/new" as Href) : router.setParams({ new: "1" }));
  const canAdd = can(me, "rxlink.submit");
  const actions: PageAction[] = canAdd
    ? [{ label: "New request", icon: "plus", hasIcon: true, kind: "main", onPhone: "bar", onPress: add }]
    : [];
  const none: StateViewProps = {
    icon: "pill",
    tone: "blue",
    title: "No requests yet",
    text: `${WHAT_TO_SEND} ${WHAT_WE_DO}`,
    // A phone has the button at the bottom already.
    action: canAdd && !isPhone ? { label: "New request", onPress: add } : undefined,
  };
  return (
    <>
      <ListAndRecord
        page={{ title: "RxLink", subtitle: isPhone ? "Your requests" : undefined, actions }}
        listLabel="My requests"
        list={<RequestList list={list} openId={id} empty={isPhone ? none : { ...none, action: undefined, text: "Yours are listed here." }} />}
        record={record}
        recordState={state}
        isOnRecord={isOnRecord}
        nothingPicked={none}
      />
      {isPhone ? null : (
        <NewRequestDialog key={isAdding ? "open" : "closed"} isOpen={!!isAdding} onClose={() => router.setParams({ new: undefined })} />
      )}
    </>
  );
}

const countText = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

const noteOf = ({ photoCount, answerCount }: Pick<LinkRequestItem, "photoCount" | "answerCount">) =>
  [countText(photoCount, "photo"), ...(answerCount ? [countText(answerCount, "answer")] : [])].join(", ");

interface RequestListProps {
  list: PagedList<LinkRequestItem>;
  openId?: string;
  empty: StateViewProps;
}

function RequestList({ list, openId, empty }: RequestListProps) {
  const isPhone = useLayout() === "phone";
  return (
    <PagedListView
      list={list}
      keyOf={(row) => row.id}
      empty={empty}
      header={
        isPhone && list.items.length ? (
          <View className="pt-4">
            <Banner tone="blue" icon="camera-outline" title={WHAT_TO_SEND} text={WHAT_WE_DO} />
          </View>
        ) : undefined
      }
      renderItem={(row) => (
        <ListRow
          top={`${row.code} · ${timeAgoLabel(row.createdAt)}`}
          title={row.title}
          note={noteOf(row)}
          tag={<StatusTag of="rxlink" value={row.status} />}
          isSelected={row.id === openId}
          href={linkHref(row.id)}
        />
      )}
    />
  );
}
