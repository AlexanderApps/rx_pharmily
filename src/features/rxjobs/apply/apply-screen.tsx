import { router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FormPage } from "@/shared/layout/form-page";
import { Page } from "@/shared/layout/page";
import { goBack } from "@/shared/layout/phone-header";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { useApplications, useJob, type Job } from "../api";
import { ApplyFields } from "./apply-fields";
import { useApply, whyNotApply } from "./use-apply";

/** /jobs/apply?id= is the application as a page, for phones. */
export function ApplyScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="Jobs" title="Apply">
      <Load id={id ?? ""} />
    </FeatureGate>
  );
}

const backTo = (id: string) => ({ label: "RxJobs", href: (id ? `/jobs/record?id=${id}` : "/jobs") as Href });

function Load({ id }: { id: string }) {
  const me = useMe();
  const job = useJob(id);
  const applications = useApplications(id);
  if (job.data && applications.data) {
    const why =
      job.data.postedBy === me.id
        ? "This is your own listing"
        : applications.data.some((one) => one.applicantId === me.id)
          ? "You applied for this already"
          : whyNotApply(me, job.data);
    if (!why) return <ApplyPage job={job.data} />;
    return (
      <Page title="Apply" back={backTo(id)}>
        <StateView
          icon="lock-outline"
          title={why}
          action={{ label: "Back to the job", kind: "outline", onPress: () => router.replace(backTo(id).href) }}
        />
      </Page>
    );
  }
  const failed = job.error ?? applications.error;
  return (
    <Page title="Apply" back={backTo(id)}>
      {failed || !id ? (
        <ErrorView
          error={toAppError(failed ?? { status: 404 })}
          onRetry={() => {
            void job.refetch();
            void applications.refetch();
          }}
        />
      ) : (
        <RecordSkeleton />
      )}
    </Page>
  );
}

function ApplyPage({ job }: { job: Job }) {
  const back = backTo(job.id);
  const form = useApply(job);
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: !!form.note.trim(),
    title: "Leave without sending?",
    message: "What you wrote will be lost.",
    confirmLabel: "Leave",
    cancelLabel: "Keep writing",
  });
  const send = async () => {
    if (!(await form.send())) return;
    allowLeaving();
    goBack(back.href);
  };
  return (
    <FormPage
      page={{
        title: "Apply",
        subtitle: job.title,
        back,
        actions: [{ label: "Send application", icon: "send-outline", kind: "main", busyLabel: "Sending", onPress: send }],
      }}
    >
      <ApplyFields form={form} />
    </FormPage>
  );
}
