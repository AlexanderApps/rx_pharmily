import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { useAnswers, useSearch, type SearchRecord } from "../api";
import { draftOf, newDraft } from "../draft";
import { SearchForm } from "./search-form";

/** /mediscope/new starts a search, and /mediscope/new?id= changes a draft or one that is open. */
export function SearchFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Saving a new one puts its id in the address. The form stays as it is then.
  const [openedId] = useState(id);
  return (
    <FeatureGate feature="MediScope" title="New search">
      {openedId ? <Saved id={openedId} /> : <New />}
    </FeatureGate>
  );
}

const InPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <Page title={title} back={{ label: "MediScope", href: "/mediscope" as Href }}>
    {children}
  </Page>
);

const goToList = {
  label: "Back to MediScope",
  kind: "outline",
  onPress: () => router.replace("/mediscope" as Href),
} as const;

function New() {
  const me = useMe();
  const [start] = useState(() => newDraft(me.facilities));
  const why = !can(me, "mediscope.create")
    ? { icon: "lock-outline" as const, title: "You can't post a search yet", text: "Only verified pharmacists can." }
    : !me.facilities.length
      ? {
          icon: "domain" as const,
          title: "Join a facility first",
          text: "A search is always from a facility. Ask yours to add you, or register it from your account.",
        }
      : null;
  if (!why) return <SearchForm start={start} from="nothing" />;
  return (
    <InPage title="New search">
      <StateView {...why} action={goToList} />
    </InPage>
  );
}

const canEdit = (search: SearchRecord) =>
  (search.status === "draft" || search.status === "published") && !search.isFromErp && !search.isRemoved;

function Saved({ id }: { id: string }) {
  const mine = useMine();
  const search = useSearch(id, "always");
  const answers = useAnswers(id);
  // What is on the server now, never an older copy: this is about to be written over.
  const [start, setStart] = useState<SearchRecord | null>(null);
  const { data, error, isFetchedAfterMount } = search;
  if (!start && data && isFetchedAfterMount && !error && canEdit(data) && isMine(mine, data.createdBy, data.facilityId)) {
    setStart(data);
  }
  const problem = error ?? answers.error;

  if (start && answers.data) {
    return (
      <SearchForm
        start={draftOf(start)}
        from={start.status === "draft" ? "draft" : "open"}
        hasAnswers={answers.data.length > 0}
      />
    );
  }
  if (problem && toAppError(problem).kind !== "not-found") {
    return (
      <InPage title="Edit search">
        <ErrorView
          error={toAppError(problem)}
          onRetry={() => {
            void search.refetch();
            void answers.refetch();
          }}
        />
      </InPage>
    );
  }
  if (problem || (data && isFetchedAfterMount && !start)) {
    return (
      <InPage title="Edit search">
        <StateView
          icon="file-lock-outline"
          title="This search can't be changed"
          text="Only a draft or an open search of your own facility can. One that came from your ERP is changed there."
          action={goToList}
        />
      </InPage>
    );
  }
  return (
    <InPage title="Edit search">
      <RecordSkeleton />
    </InPage>
  );
}
