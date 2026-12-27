import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { useDonation } from "../api";
import { draftOf, newDraft, type Draft } from "../draft";
import { DonationForm } from "./donation-form";

/** /donations/new gives something away, and /donations/new?id= changes a donation that is posted. */
export function DonationFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="Donations" title="Give a donation">
      {id ? <Posted key={id} id={id} /> : <New />}
    </FeatureGate>
  );
}

const InPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <Page title={title} back={{ label: "Donations", href: "/donations" as Href }}>
    {children}
  </Page>
);

const goToList = {
  label: "Back to Donations",
  kind: "outline",
  onPress: () => router.replace("/donations" as Href),
} as const;

function New() {
  const me = useMe();
  const [start] = useState(() => newDraft(me.facilities));
  const why = !can(me, "donations.create")
    ? { icon: "lock-outline" as const, title: "You can't post a donation yet", text: "Only verified professionals can." }
    : !me.facilities.length
      ? {
          icon: "domain" as const,
          title: "Join a facility first",
          text: "A donation is always from a facility. Ask yours to add you, or register it from your account.",
        }
      : null;
  if (!why) return <DonationForm start={start} isPosted={false} />;
  return (
    <InPage title="Give a donation">
      <StateView {...why} action={goToList} />
    </InPage>
  );
}

function Posted({ id }: { id: string }) {
  const mine = useMine();
  const { data, error, refetch, isFetchedAfterMount } = useDonation(id, "always");
  // What is on the server now, never an older copy: this is about to be written over.
  const [start, setStart] = useState<Draft | null>(null);
  const canEdit = !!data && !data.isRemoved && isMine(mine, data.createdBy, data.facilityId);
  if (!start && canEdit && isFetchedAfterMount && !error) setStart(draftOf(data));
  if (start) return <DonationForm start={start} isPosted />;
  if (error && toAppError(error).kind !== "not-found") {
    return (
      <InPage title="Edit donation">
        <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
      </InPage>
    );
  }
  if (error || (data && isFetchedAfterMount)) {
    return (
      <InPage title="Edit donation">
        <StateView
          icon="file-lock-outline"
          title="This donation can't be changed"
          text="Only one of your own facility can."
          action={goToList}
        />
      </InPage>
    );
  }
  return (
    <InPage title="Edit donation">
      <RecordSkeleton />
    </InPage>
  );
}
