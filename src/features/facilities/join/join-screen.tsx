import { Redirect, useLocalSearchParams, type Href } from "expo-router";
import { ScrollView } from "react-native";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Sheet } from "@/shared/ui/sheet";
import type { PlaceKind } from "../place";
import { placeHref, PLACES } from "../place-href";
import { JoinPicker } from "./join-picker";

type JoinParams = {
  kind?: string;
  /** The facility that joins an organization. */
  for?: string;
};

const kindOf = (kind: string | undefined): PlaceKind => (kind === "organization" ? "organization" : "facility");

/** A page of its own on a phone. A PC opens the dialog over the facilities. */
export function JoinScreen() {
  const isPhone = useLayout() === "phone";
  const { kind, for: forFacility } = useLocalSearchParams<JoinParams>();
  if (!isPhone) {
    const at = forFacility ? `id=${encodeURIComponent(forFacility)}&` : "";
    return <Redirect href={`/facilities/record?${at}join=${kindOf(kind)}${forFacility ? "&for=1" : ""}` as Href} />;
  }
  return (
    <Page
      title={forFacility ? "Join an organization" : "Join a facility"}
      back={{ label: "My facilities", href: forFacility ? placeHref("facility", forFacility) : PLACES }}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pt-3">
        <JoinPicker startsWith={kindOf(kind)} forFacility={forFacility} />
      </ScrollView>
    </Page>
  );
}

/** `kind` opens it. */
export function JoinDialog({ kind, forFacility, onClose }: { kind?: string; forFacility?: string; onClose: () => void }) {
  return (
    <Sheet
      title={forFacility ? "Join an organization" : "Join a facility or organization"}
      isOpen={!!kind}
      onClose={onClose}
      isTall
      isWide
    >
      <JoinPicker startsWith={kindOf(kind)} forFacility={forFacility} />
    </Sheet>
  );
}
