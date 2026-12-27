import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { Owner } from "@/lib/private-files";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { PersonRow } from "@/shared/ui/person-row";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatShortDate } from "@/shared/utils/format-date";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "../after";
import { ADMIN_HUB } from "../pages";
import { fetchKyc, kycHref, kycKeys, kycType, type KycItem, type KycView } from "./api";
import { useKycRecord } from "./use-kyc-record";

type Params = { id?: string; type?: string };

const VIEWS: { value: KycView; label: string }[] = [
  { value: "pending", label: "Waiting" },
  { value: "verified", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const EMPTY: Record<KycView, StateViewProps> = {
  pending: { icon: "check-all", tone: "blue", title: "Nobody is waiting", text: "Everyone who sent documents has an answer." },
  verified: { icon: "shield-check-outline", title: "Nobody is verified yet", text: "Whoever you approve shows here." },
  rejected: { icon: "shield-off-outline", title: "Nobody was rejected", text: "Whoever you reject shows here, with your reason." },
};

/** /admin/kyc is the list on a phone. /admin/kyc/record is one of them, with the list beside it on a PC. */
export function KycScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, type } = useLocalSearchParams<Params>();
  if (!isPhone && !isOnRecord) return <Redirect href={kycHref()} />;
  if (isPhone && isOnRecord && !(id && kycType(type))) return <Redirect href={"/admin/kyc" as Href} />;
  return <KycList isOnRecord={isOnRecord} />;
}

function KycList({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const { id, type: typed } = useLocalSearchParams<Params>();
  const [view, setView] = useState<KycView>("pending");
  const list = usePagedList(kycKeys.list(view), (cursor, signal) => fetchKyc(view, cursor, signal));

  const named = kycType(typed);
  const open: Owner | undefined = id && named ? { type: named, id } : isPhone ? undefined : list.items[0];
  const isOpen = (item: KycItem) => item.id === open?.id && item.type === open.type;
  const index = list.items.findIndex(isOpen);
  const isWaiting = view === "pending";

  const showNext = () => {
    const next = nextAfter(list.items, isOpen);
    takeOut<KycItem>(client, kycKeys.list("pending"), isOpen);
    if (next || !isPhone) router.setParams({ type: next?.type, id: next?.id });
    else router.dismissTo("/admin/kyc" as Href);
  };
  const { record, state } = useKycRecord(open, {
    place: isWaiting && index >= 0 ? `${index + 1} of ${list.items.length} waiting` : undefined,
    onDecided: showNext,
  });
  return (
    <ListAndRecord
      page={{
        title: "KYC review",
        subtitle: isWaiting && list.items.length ? `${list.items.length} waiting` : undefined,
        back: isPhone ? { ...ADMIN_HUB, href: isOnRecord ? ("/admin/kyc" as Href) : ADMIN_HUB.href } : undefined,
      }}
      listLabel="People and places to check"
      listHeader={
        <ViewTabs
          label="Show"
          views={VIEWS}
          value={view}
          onChange={(value) => {
            setView(value);
            if (!isPhone) router.setParams({ type: undefined, id: undefined });
          }}
        />
      }
      list={
        <PagedListView
          list={list}
          keyOf={(item) => `${item.type} ${item.id}`}
          empty={EMPTY[view]}
          isFlat
          renderItem={(item) => (
            <PersonRow
              name={item.name}
              color={item.color}
              imageUrl={item.imageUrl}
              note={item.note}
              end={!item.createdAt ? undefined : isWaiting ? waitingFor(item.createdAt) : formatShortDate(item.createdAt)}
              hasLine
              isSelected={isOpen(item)}
              href={kycHref(item)}
            />
          )}
          footer={isWaiting ? <NextNote text="After each decision, the next one opens by itself." /> : undefined}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={EMPTY[view]}
    />
  );
}

const NextNote = ({ text }: { text: string }) => (
  <View className="px-4 py-3.5">
    <Text kind="help" tone="faint" className="text-center web:md:text-left">
      {text}
    </Text>
  </View>
);
