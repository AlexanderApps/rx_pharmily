import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { fetchRxRfq, rxRfqKeys } from "../api";
import { draftOf, newDraft } from "../draft";
import { RequestForm } from "./request-form";

/** /rfqs/new starts an RxRFQ, and /rfqs/new?id= goes on with a saved draft. */
export function RequestFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Saving a new one puts its id in the address. The form stays as it is then.
  const [openedId] = useState(id);
  return (
    <FeatureGate feature="RxRFQ" title="New RxRFQ">
      {openedId ? <SavedDraft id={openedId} /> : <NewDraft />}
    </FeatureGate>
  );
}

const InPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <Page title={title} back={{ label: "RxRFQs", href: "/rfqs" as Href }}>
    {children}
  </Page>
);

const goToList = { label: "Back to RxRFQs", kind: "outline", onPress: () => router.replace("/rfqs" as Href) } as const;

function NewDraft() {
  const me = useMe();
  const [start] = useState(() => newDraft(me.facilities));
  if (!can(me, "rxrfq.create")) {
    return (
      <InPage title="New RxRFQ">
        <StateView
          icon="lock-outline"
          title="You can't ask for quotes yet"
          text="Only verified pharmacists can post an RxRFQ."
          action={goToList}
        />
      </InPage>
    );
  }
  if (!me.facilities.length) {
    return (
      <InPage title="New RxRFQ">
        <StateView
          icon="domain"
          title="Join a facility first"
          text="An RxRFQ is always from a facility. Ask yours to add you, or register it from your account."
          action={goToList}
        />
      </InPage>
    );
  }
  return <RequestForm start={start} isFromServer={false} />;
}

function SavedDraft({ id }: { id: string }) {
  const mine = useMine();
  const { data, error, refetch, isFetchedAfterMount } = useQuery({
    queryKey: rxRfqKeys.one(id),
    queryFn: ({ signal }) => fetchRxRfq(id, signal),
    refetchOnMount: "always",
  });
  // What is on the server now, never an older copy: this is about to be written over.
  const [start, setStart] = useState<ReturnType<typeof draftOf> | null>(null);
  if (!start && data && isFetchedAfterMount && !error && data.status === "draft") setStart(draftOf(data));
  if (start) {
    return isMine(mine, data?.createdBy ?? "", start.facilityId ?? "") ? (
      <RequestForm start={start} isFromServer />
    ) : (
      <NotEditable />
    );
  }
  if (error) {
    const problem = toAppError(error);
    if (problem.kind === "not-found") return <NotEditable />;
    return (
      <InPage title="Edit draft">
        <ErrorView error={problem} onRetry={() => void refetch()} />
      </InPage>
    );
  }
  if (data && isFetchedAfterMount) return <NotEditable />;
  return (
    <InPage title="Edit draft">
      <RecordSkeleton />
    </InPage>
  );
}

const NotEditable = () => (
  <InPage title="Edit draft">
    <StateView
      icon="file-lock-outline"
      title="This RxRFQ can't be changed"
      text="Only a draft of your own facility can. Once it is published, suppliers rely on what it says."
      action={goToList}
    />
  </InPage>
);
