import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { useEmployers, useJob, type EmployerOption, type Job } from "../api";
import { draftOf, newDraft, type Draft } from "../draft";
import { JobForm } from "./job-form";

/** /jobs/new posts a job, and /jobs/new?id= changes one that is posted. */
export function JobFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="Jobs" title="Post a job">
      {id ? <Posted key={id} id={id} /> : <New />}
    </FeatureGate>
  );
}

const InPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <Page title={title} back={{ label: "RxJobs", href: "/jobs" as Href }}>
    {children}
  </Page>
);

const goToList = { label: "Back to RxJobs", kind: "outline", onPress: () => router.replace("/jobs" as Href) } as const;

const useMyEmployers = () => {
  const me = useMe();
  return useEmployers(me.id, me.facilities.map((facility) => facility.id));
};

/** With only one place to hire for, that one is filled in. */
function startFrom(employers: EmployerOption[]): Draft {
  const [only] = employers;
  return employers.length === 1 ? { ...newDraft(), employer: only.employer, place: only.place } : newDraft();
}

function New() {
  const me = useMe();
  const employers = useMyEmployers();
  const [start, setStart] = useState<Draft | null>(null);
  if (!can(me, "jobs.post")) {
    return (
      <InPage title="Post a job">
        <StateView icon="lock-outline" title="You can't post a job yet" text="Only verified professionals can." action={goToList} />
      </InPage>
    );
  }
  if (!start && employers.data) setStart(startFrom(employers.data));
  if (start && employers.data) return <JobForm start={start} employers={employers.data} isPosted={false} />;
  return (
    <InPage title="Post a job">
      {employers.error ? (
        <ErrorView error={toAppError(employers.error)} onRetry={() => void employers.refetch()} />
      ) : (
        <RecordSkeleton />
      )}
    </InPage>
  );
}

const canEdit = (job: Job, userId: string) =>
  job.postedBy === userId && !job.isRemoved && (job.status === "open" || job.status === "expired");

function Posted({ id }: { id: string }) {
  const me = useMe();
  const employers = useMyEmployers();
  const { data, error, refetch, isFetchedAfterMount } = useJob(id, "always");
  // What is on the server now, never an older copy: this is about to be written over.
  const [start, setStart] = useState<Job | null>(null);
  if (!start && data && isFetchedAfterMount && !error && canEdit(data, me.id)) setStart(data);
  if (start && employers.data) return <Editing job={start} employers={employers.data} />;

  const problem = error ?? employers.error;
  if (problem && toAppError(problem).kind !== "not-found") {
    return (
      <InPage title="Edit job">
        <ErrorView
          error={toAppError(problem)}
          onRetry={() => {
            void refetch();
            void employers.refetch();
          }}
        />
      </InPage>
    );
  }
  if (problem || (data && isFetchedAfterMount && !start)) {
    return (
      <InPage title="Edit job">
        <StateView
          icon="file-lock-outline"
          title="This job can't be changed"
          text="Only the person who posted it can, while it is open."
          action={goToList}
        />
      </InPage>
    );
  }
  return (
    <InPage title="Edit job">
      <RecordSkeleton />
    </InPage>
  );
}

function Editing({ job, employers }: { job: Job; employers: EmployerOption[] }) {
  const [start] = useState(() => draftOf(job));
  const { employer } = job;
  // Someone who left the facility still looks after the jobs they posted for it.
  const isListed = employer.kind === "other" || employers.some((one) => one.employer.kind !== "other" && one.employer.id === employer.id);
  const all = isListed ? employers : [{ employer, name: job.company, place: job.place }, ...employers];
  return <JobForm start={start} employers={all} isPosted />;
}
