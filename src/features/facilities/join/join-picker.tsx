import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { toast } from "@/shared/hooks/use-toast";
import { useFrame } from "@/shared/layout/frame-context";
import { useTheme } from "@/shared/theme/use-theme";
import { Avatar } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { SearchField } from "@/shared/ui/search-field";
import { StateView } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { useMyPlaces } from "../my-places";
import { askForFacility, askToJoin, useAskedOrganization } from "../people";
import { placeKeys, placeWords, type PlaceKind } from "../place";
import { placeHref } from "../place-href";
import { findPlaces, type FoundPlace } from "./find-places";

const MIN_LETTERS = 2;

const KINDS: { value: PlaceKind; label: string }[] = [
  { value: "facility", label: "Facilities" },
  { value: "organization", label: "Organizations" },
];

interface JoinPickerProps {
  startsWith: PlaceKind;
  /** This facility joins an organization, instead of the person joining something. */
  forFacility?: string;
}

/** Finds a facility or organization and asks to join it. */
export function JoinPicker({ startsWith, forFacility }: JoinPickerProps) {
  const me = useMe();
  const { colors } = useTheme();
  const { links } = useFrame();
  const [kind, setKind] = useState<PlaceKind>(forFacility ? "organization" : startsWith);
  const [typed, setTyped] = useState("");
  const wanted = typed.trim();
  const text = useDebounced(wanted, 300);
  const isLongEnough = wanted.length >= MIN_LETTERS;
  const { data, error, isFetching } = useQuery({
    queryKey: [...placeKeys.all, "find", kind, text],
    queryFn: ({ signal }) => findPlaces(kind, text, signal),
    enabled: text.length >= MIN_LETTERS,
    placeholderData: keepPreviousData,
  });

  if (me.verification !== "verified") {
    return (
      <StateView
        icon="shield-lock-outline"
        tone="blue"
        title="Get verified first"
        text="Then you can ask to join the facility you work for."
        action={{ label: "Open Verification", onPress: () => router.push(links.verification) }}
      />
    );
  }

  const found = isLongEnough ? (data ?? []) : [];
  return (
    <View className="gap-3 px-4 pb-4 web:md:px-5">
      {forFacility ? null : <ViewTabs label="What to join" views={KINDS} value={kind} onChange={setKind} />}
      <SearchField label="Search by name, town or region" value={typed} onChange={setTyped} isAutoFocused />
      {error && isLongEnough ? (
        <Text role="alert" tone="red">
          {toAppError(error).message}
        </Text>
      ) : found.length ? (
        <View>
          {found.map((place) => (
            <Row key={place.id} kind={kind} place={place} forFacility={forFacility} />
          ))}
        </View>
      ) : isLongEnough && (isFetching || text !== wanted) ? (
        <View className="items-center py-3">
          <ActivityIndicator color={colors.primary} aria-label="Searching" />
        </View>
      ) : (
        <Text tone="faint">
          {isLongEnough ? `Nothing verified here matches “${wanted}”.` : "Type at least two letters."}
        </Text>
      )}
      {forFacility ? null : (
        <TextLink
          label={kind === "facility" ? "Not here? Add a new facility" : "Not here? Add a new organization"}
          href={`/facilities/new?kind=${kind}` as Href}
        />
      )}
      <Text kind="help" tone="faint">
        You hear the answer in your notifications.
      </Text>
    </View>
  );
}

function Row({ kind, place, forFacility }: { kind: PlaceKind; place: FoundPlace; forFacility?: string }) {
  const { id, name, imageUrl } = place;
  const { id: userId } = useMe();
  const client = useQueryClient();
  const { data: mine } = useMyPlaces();
  const { data: asked = [] } = useAskedOrganization(forFacility ?? "", !!forFacility);
  const isMember = !forFacility && mine?.places.some((one) => one.id === id);
  const isAsked = forFacility
    ? asked.some((one) => one.id === id)
    : mine?.requests.some((one) => one.placeId === id && !one.isRefused);

  const ask = async () => {
    try {
      if (forFacility) await askForFacility(client, forFacility, id, userId);
      else await askToJoin(client, kind, id, userId);
      toast.success("Sent. You hear from us when there is an answer.");
    } catch (error) {
      toast.error(`Not sent. ${toAppError(error).message}`);
    }
  };

  return (
    <View className="min-h-[60px] flex-row items-center gap-3 border-b border-line py-2">
      <Tappable
        href={forFacility ? undefined : placeHref(kind, id)}
        className="min-w-0 flex-1 flex-row items-center gap-3 rounded-lg"
        tapClassName="hover:opacity-80 active:opacity-70"
      >
        <Avatar name={name} imageUrl={imageUrl} />
        <View className="min-w-0 flex-1">
          <Text kind="strong" numberOfLines={2}>
            {name}
          </Text>
          <Text kind="help" tone="faint" numberOfLines={1}>
            {placeWords(place)}
          </Text>
        </View>
      </Tappable>
      {isMember ? (
        <View>
          <Tag label="You belong to it" tone="green" icon="check" />
        </View>
      ) : isAsked ? (
        <View>
          <Tag label="Asked" tone="amber" icon="clock-outline" />
        </View>
      ) : (
        <Button kind="tint" label="Ask to join" busyLabel="Asking" onPress={ask} />
      )}
    </View>
  );
}
