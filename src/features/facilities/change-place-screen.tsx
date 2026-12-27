import { Redirect, useLocalSearchParams } from "expo-router";
import { AskChangePage } from "@/features/profile-updates/ask-change-page";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { placeValues, useChangePlace } from "./change-place";
import { useMyPlaces } from "./my-places";
import { ownerOf, usePlace, type Place, type PlaceKind } from "./place";
import { placeHref, PLACES } from "./place-href";

/** The details of a facility or organization, on a phone. A PC has a dialog over its page. */
export function ChangePlaceScreen() {
  const isPhone = useLayout() === "phone";
  const { id = "", kind: named } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const kind: PlaceKind = named === "organization" ? "organization" : "facility";
  const { data: place, error, refetch } = usePlace(kind, id);
  const { data: mine } = useMyPlaces();
  if (!id) return <Redirect href={PLACES} />;
  const runsIt = mine?.places.some((one) => one.id === id && one.runsIt);
  if (!isPhone || (mine && !runsIt) || place?.verification === "pending") return <Redirect href={placeHref(kind, id)} />;
  if (place && mine) return <Form place={place} />;
  return (
    <Page title="Ask for a change" back={{ label: "Back", href: placeHref(kind, id) }}>
      {error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />}
    </Page>
  );
}

function Form({ place }: { place: Place }) {
  const { saveDetails } = useChangePlace(place);
  return (
    <AskChangePage
      owner={ownerOf(place)}
      now={placeValues(place)}
      onSave={place.verification === "verified" ? undefined : saveDetails}
      back={{ label: place.name, href: placeHref(place.kind, place.id) }}
    />
  );
}
