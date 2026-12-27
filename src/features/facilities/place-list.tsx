import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { PersonRow } from "@/shared/ui/person-row";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { useMyPlaces, type MyPlace, type MyRequest } from "./my-places";
import { placeHref } from "./place-href";

/** With nothing at all to show. */
export const NONE_YET =
  "Join the one you work for, or add it if it isn't here. You need one to ask for quotes, give things away and post jobs.";

const roleWords = ({ kind, runsIt }: MyPlace) => (!runsIt ? "Member" : kind === "facility" ? "You are the owner" : "You run it");

/** The facilities and organizations of this person, and the ones they are waiting for. */
export function PlaceList({ openId }: { openId?: string }) {
  const { data, error, refetch } = useMyPlaces();
  if (!data) {
    return error ? (
      <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
    ) : (
      <View className="p-4 web:md:p-0">
        <RowsSkeleton count={4} />
      </View>
    );
  }
  const { places, requests } = data;
  const of = (kind: MyPlace["kind"]) =>
    places
      .filter((place) => place.kind === kind)
      .map((place) => (
        <PersonRow
          key={place.id}
          name={place.name}
          imageUrl={place.imageUrl}
          note={place.isVerified ? roleWords(place) : `${roleWords(place)}, not verified yet`}
          unread={place.waiting}
          href={placeHref(kind, place.id)}
          isSelected={place.id === openId}
        />
      ));
  return (
    <ScrollView contentContainerClassName="gap-5 p-4 pb-8 web:md:gap-0 web:md:p-0 web:md:pb-4">
      {places.length || requests.length ? null : (
        <>
          <OnPhone>
            <StateView icon="domain" tone="blue" title="No facility yet" text={NONE_YET} />
          </OnPhone>
          <OnLarge>
            <Text tone="faint" className="p-4">
              Yours are listed here.
            </Text>
          </OnLarge>
        </>
      )}
      <Group title="Facilities">{of("facility")}</Group>
      <Group title="Organizations">{of("organization")}</Group>
      <Group title="Waiting for an answer">
        {requests.map((request) => (
          <RequestRow key={request.id} request={request} isOpen={request.placeId === openId} />
        ))}
      </Group>
      <OnPhone>
        <MenuGroup title={places.length ? "Work somewhere else too?" : undefined}>
          <MenuRow icon="magnify" label="Join a facility or organization" href={"/facilities/join" as Href} />
          <MenuRow icon="plus" label="Add one that isn't here yet" href={"/facilities/new" as Href} />
        </MenuGroup>
      </OnPhone>
    </ScrollView>
  );
}

function RequestRow({ request, isOpen }: { request: MyRequest; isOpen: boolean }) {
  const { kind, name, placeId, isRefused, reason, sentAt } = request;
  const sent = `sent ${formatShortDate(sentAt)}`;
  return (
    <PersonRow
      name={name}
      note={isRefused ? (reason ?? "An admin didn't approve it") : placeId ? `You asked to join, ${sent}` : `New ${kind}, ${sent}`}
      href={placeId ? placeHref(kind, placeId) : undefined}
      isSelected={isOpen}
      tag={
        isRefused ? (
          <Tag label="Not approved" tone="red" icon="close-circle-outline" />
        ) : (
          <Tag label={placeId ? "Waiting" : "In review"} tone="amber" icon="clock-outline" />
        )
      }
    />
  );
}

/** A card on a phone, flat rows on a PC. Nothing at all without rows. */
function Group({ title, children }: { title: string; children: ReactNode[] }) {
  if (!children.length) return null;
  return (
    <View role="group" aria-label={title} className="gap-2 web:md:gap-0">
      <Text
        kind="label"
        tone="quiet"
        role="heading"
        aria-level={2}
        className="web:md:px-4 web:md:pb-1.5 web:md:pt-3.5 web:md:font-semibold"
      >
        {title}
      </Text>
      <View className="overflow-hidden rounded-2xl border border-line bg-card web:md:rounded-none web:md:border-x-0 web:md:border-t-0 web:md:bg-transparent">
        {children.map((row, index) => (
          <View key={index} className={index ? "border-t border-line" : ""}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}
