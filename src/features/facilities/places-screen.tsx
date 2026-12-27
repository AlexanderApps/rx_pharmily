import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { JoinDialog } from "./join/join-screen";
import { useMyPlaces } from "./my-places";
import type { PlaceKind } from "./place";
import { placeHref, PLACES } from "./place-href";
import { NONE_YET, PlaceList } from "./place-list";
import { usePlaceRecord } from "./use-place-record";

type RecordParams = {
  id?: string;
  /** Which tab the dialog for joining starts on. Open while it is there. */
  join?: string;
  /** The open facility joins an organization, not the person. */
  for?: string;
};

/**
 * /facilities is the list on a phone. /facilities/record and /organizations/record are one of
 * them, with the list beside it on a PC, which goes there straight away.
 */
export function PlacesScreen() {
  const isPhone = useLayout() === "phone";
  if (!isPhone) return <Redirect href={"/facilities/record" as Href} />;
  return <Places kind="facility" isOnRecord={false} />;
}

export function PlaceScreen({ kind }: { kind: PlaceKind }) {
  const isPhone = useLayout() === "phone";
  const { id, join } = useLocalSearchParams<RecordParams>();
  const { data } = useMyPlaces();
  if (isPhone && !id) return <Redirect href={PLACES} />;
  // Most people have one. A PC opens it, instead of asking them to pick it: where someone waits, or the first.
  const first = data?.places.find((place) => place.waiting) ?? data?.places[0];
  if (!id && !join && first) return <Redirect href={placeHref(first.kind, first.id)} />;
  return <Places kind={kind} id={id} isOnRecord />;
}

function Places({ kind, id, isOnRecord }: { kind: PlaceKind; id?: string; isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const { join, for: forFacility } = useLocalSearchParams<RecordParams>();
  const { record, state, hasMain } = usePlaceRecord(kind, id);
  const actions: PageAction[] = [
    {
      label: "Join a facility",
      icon: "magnify",
      only: "pc",
      onPress: () => router.setParams({ join: "facility", for: undefined }),
    },
    {
      label: "New facility",
      icon: "plus",
      hasIcon: true,
      kind: hasMain ? "outline" : "main",
      onPhone: "header",
      onPress: () => router.push("/facilities/new" as Href),
    },
  ];
  return (
    <>
      <ListAndRecord
        page={{
          title: isPhone ? "My facilities" : "Facilities and organizations",
          back: { label: "Settings", href: "/settings" },
          actions,
        }}
        listLabel="My facilities and organizations"
        list={<PlaceList openId={id} />}
        record={record}
        recordState={state}
        isOnRecord={isOnRecord}
        nothingPicked={{
          icon: "domain",
          tone: "blue",
          title: "No facility yet",
          text: NONE_YET,
          action: { label: "Join a facility", onPress: () => router.setParams({ join: "facility" }) },
        }}
      />
      {isPhone ? null : (
        <JoinDialog
          kind={join}
          forFacility={forFacility ? id : undefined}
          onClose={() => router.setParams({ join: undefined, for: undefined })}
        />
      )}
    </>
  );
}
