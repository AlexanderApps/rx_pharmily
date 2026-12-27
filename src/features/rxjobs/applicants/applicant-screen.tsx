import { useLocalSearchParams, type Href } from "expo-router";
import { ScrollView } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { useApplications, useJob, type Application, type Job } from "../api";
import { ApplicantDetails } from "./applicant-details";
import { useSteps } from "./steps";

/** /jobs/applicant?id=&job= is one person who applied, for phones. */
export function ApplicantScreen() {
  const { id, job } = useLocalSearchParams<{ id?: string; job?: string }>();
  return (
    <FeatureGate feature="Jobs" title="Applicant">
      <Load id={id ?? ""} jobId={job ?? ""} />
    </FeatureGate>
  );
}

function Load({ id, jobId }: { id: string; jobId: string }) {
  const me = useMe();
  const job = useJob(jobId);
  const applications = useApplications(jobId);
  const application = applications.data?.find((one) => one.id === id);
  const back = { label: "RxJobs", href: (jobId ? `/jobs/record?view=mine&id=${jobId}` : "/jobs?view=mine") as Href };
  if (job.data && application && job.data.postedBy === me.id) {
    return <Applicant job={job.data} application={application} back={back} />;
  }
  const failed = job.error ?? applications.error;
  return (
    <Page title="Applicant" back={back}>
      {failed ? (
        <ErrorView
          error={toAppError(failed)}
          onRetry={() => {
            void job.refetch();
            void applications.refetch();
          }}
        />
      ) : jobId && (job.isPending || applications.isPending) ? (
        <RecordSkeleton />
      ) : (
        <StateView
          icon="account-outline"
          title="This application isn't here"
          text="It was taken back, or the job isn't yours."
        />
      )}
    </Page>
  );
}

function Applicant({ job, application, back }: { job: Job; application: Application; back: { label: string; href: Href } }) {
  const stepsOf = useSteps(job);
  return (
    <Page title={application.name} subtitle={job.title} back={back} actions={stepsOf(application)}>
      <ScrollView contentContainerClassName="w-full max-w-[640px] gap-4 p-4 pb-6 web:md:p-6">
        <ApplicantDetails application={application} />
        <Text kind="help" tone="faint">
          They get a notification at every step.
        </Text>
      </ScrollView>
    </Page>
  );
}
