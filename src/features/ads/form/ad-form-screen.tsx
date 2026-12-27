import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { useAd, type Ad } from "../api";
import { draftOf, newDraft } from "../draft";
import { AdForm } from "./ad-form";

/** /ads/new creates an ad, and /ads/new?id= changes one that isn't approved yet. */
export function AdFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="Ads" title="Create an ad">
      {id ? <Existing key={id} id={id} /> : <New />}
    </FeatureGate>
  );
}

const InPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <Page title={title} back={{ label: "RxAds", href: "/ads" as Href }}>
    {children}
  </Page>
);

const goToList = { label: "Back to RxAds", kind: "outline", onPress: () => router.replace("/ads" as Href) } as const;

function New() {
  const me = useMe();
  const [start] = useState(newDraft);
  if (can(me, "ads.create")) return <AdForm start={start} />;
  return (
    <InPage title="Create an ad">
      <StateView icon="lock-outline" title="You can't create an ad yet" text="Only verified professionals can." action={goToList} />
    </InPage>
  );
}

const canEdit = ({ advertiserId, status }: Ad, userId: string) =>
  advertiserId === userId && (status === "unpaid" || status === "pending" || status === "rejected");

function Existing({ id }: { id: string }) {
  const me = useMe();
  const { data, error, refetch, isFetchedAfterMount } = useAd(id, "always");
  // What is on the server now, never an older copy: this is about to be written over.
  const [ad, setAd] = useState<Ad | null>(null);
  if (!ad && data && isFetchedAfterMount && !error && canEdit(data, me.id)) setAd(data);
  if (ad) return <Editing ad={ad} />;

  const problem = error && toAppError(error);
  if (problem && problem.kind !== "not-found") {
    return (
      <InPage title="Edit ad">
        <ErrorView error={problem} onRetry={() => void refetch()} />
      </InPage>
    );
  }
  return (
    <InPage title="Edit ad">
      {problem || (data && isFetchedAfterMount) ? (
        <StateView
          icon="file-lock-outline"
          title="This ad can't be changed"
          text="Only its advertiser can, until an admin approves it."
          action={goToList}
        />
      ) : (
        <RecordSkeleton />
      )}
    </InPage>
  );
}

function Editing({ ad }: { ad: Ad }) {
  const [start] = useState(() => draftOf(ad));
  return <AdForm start={start} status={ad.status} isPaid={ad.payment?.status === "paid"} />;
}
