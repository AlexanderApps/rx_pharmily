import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { linkJob } from "@/features/chat/linked";
import { sendInChat } from "@/features/chat/send-in-chat";
import { useBookmark } from "@/features/bookmarks/use-bookmark";
import { isGone, toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { useExtendSheet } from "@/shared/ui/extend-sheet";
import { LockedButton } from "@/shared/ui/locked-button";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { formatShortDate } from "@/shared/utils/format-date";
import { shareText } from "@/shared/utils/share-text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { timeLeft } from "@/shared/utils/time-left";
import {
  deleteJob,
  extendDeadline,
  JOB_TYPES,
  jobKeys,
  setStatus,
  useApplications,
  useJob,
  type Application,
  type Job,
} from "./api";
import { ApplicantDetails } from "./applicants/applicant-details";
import { Applicants } from "./applicants/applicants";
import { useSteps } from "./applicants/steps";
import { ApplyFields } from "./apply/apply-fields";
import { useApply, whyNotApply } from "./apply/use-apply";
import { EmployerCard, JobFacts, JobText } from "./job-body";

interface OpenJob {
  record: RecordView | null;
  /** Loading, failed or gone, in place of the record. */
  state?: ReactNode;
  /** The one blue button is on the page already: send, shortlist or hire. */
  hasMain: boolean;
}

/** The open job: what is shown and what this person can do with it. */
export function useJobRecord(id: string | undefined): OpenJob {
  const me = useMe();
  const job = useJob(id ?? "");
  const applications = useApplications(id ?? "");
  const theirs = useOthersJob(job.data, applications.data);
  const own = useOwnJob(job.data, applications.data);

  if (!id) return { record: null, hasMain: false };
  if (!job.data || isGone(job.error)) {
    if (!job.error) return { record: null, state: <RecordSkeleton />, hasMain: false };
    const error = toAppError(job.error);
    return {
      record: null,
      hasMain: false,
      state:
        error.kind === "not-found" ? (
          <StateView
            icon="file-search-outline"
            title="This job isn't open any more"
            text="It was closed or deleted."
            action={{ label: "Back to RxJobs", kind: "outline", onPress: () => router.replace("/jobs" as Href) }}
          />
        ) : (
          <ErrorView error={error} onRetry={() => void job.refetch()} />
        ),
    };
  }

  const { data } = job;
  const isOwn = data.postedBy === me.id;
  const part = isOwn ? own : theirs;
  const failed = applications.error && !applications.data ? (
    <Banner
      tone="red"
      icon="alert-circle-outline"
      title={isOwn ? "The applicants didn't load." : "Your application didn't load."}
      action={{ label: "Try again", onPress: () => void applications.refetch() }}
    />
  ) : null;
  return {
    hasMain: !!part.hasMain,
    record: {
      id: data.id,
      title: data.title,
      place: [data.company, data.place].filter(Boolean).join(", "),
      when: `Posted ${timeAgoInText(data.createdAt)}`,
      status: isOwn || data.status !== "open" ? <StatusTag of="job" value={data.status} /> : undefined,
      actions: part.actions,
      note:
        data.isRemoved || (data.deadline && data.status === "open" && timeLeft(data.deadline).state === "soon") ? (
          <>
            {data.isRemoved ? (
              <Banner
                tone="red"
                icon="alert-circle-outline"
                title="An admin took this down"
                text={isOwn ? (data.removedReason ?? "Contact support to ask why.") : undefined}
                isTall
              />
            ) : null}
            {data.deadline && data.status === "open" && timeLeft(data.deadline).state === "soon" ? (
              <TimeLeftBanner deadline={data.deadline} />
            ) : null}
          </>
        ) : null,
      lead: (
        <>
          {isOwn ? (
            (failed ?? part.lead)
          ) : (
            <>
              <OnPhone>
                <EmployerCard job={data} />
              </OnPhone>
              {failed ?? part.lead}
            </>
          )}
          <JobFacts job={data} />
          <JobText job={data} />
          {isOwn ? null : (
            <OnLarge>
              <EmployerCard job={data} />
            </OnLarge>
          )}
        </>
      ),
      aside: part.aside,
      body: part.sheet,
    },
  };
}

interface Part {
  actions: PageAction[];
  lead?: ReactNode;
  aside?: ReactNode;
  sheet?: ReactNode;
  hasMain?: boolean;
}

const NOTHING: Part = { actions: [] };

const share = (job: Job): PageAction => ({
  label: "Share",
  icon: "share-outline",
  kind: "icon",
  onPress: () =>
    shareText(job.title, [
      [job.company, job.place].filter(Boolean).join(", "),
      [JOB_TYPES[job.type] ?? job.type, job.pay].filter(Boolean).join(", "),
      ...(job.deadline ? [`Apply by ${formatShortDate(job.deadline)}`] : []),
    ]),
});

/** For everyone else: read it, keep it, apply for it. */
function useOthersJob(job: Job | undefined, applications: Application[] | undefined): Part {
  const me = useMe();
  const form = useApply(job);
  const bookmark = useBookmark("job", job?.id ?? "", {
    title: job?.title ?? "",
    subtitle: job?.company,
    status: job?.status,
  });
  if (!job) return NOTHING;

  // An admin is given everyone's applications. Only their own counts here.
  const sent = applications?.find((application) => application.applicantId === me.id);
  const lockedReason = whyNotApply(me, job);
  const canApply = !!applications && !sent;

  return {
    hasMain: canApply && !lockedReason,
    actions: [
      {
        label: bookmark.isOn ? "Remove bookmark" : "Bookmark",
        icon: bookmark.isOn ? "bookmark" : "bookmark-outline",
        kind: "icon",
        isOn: bookmark.isOn,
        onPress: bookmark.toggle,
      },
      share(job),
      ...sendInChat(me, linkJob(job)),
      ...(canApply
        ? [
            {
              label: "Apply",
              icon: "send-outline",
              kind: "main",
              only: "phone",
              lockedReason,
              onPress: () => router.push(`/jobs/apply?id=${job.id}` as Href),
            } satisfies PageAction,
          ]
        : []),
    ],
    lead: sent ? (
      <OnPhone>
        <Sent application={sent} />
      </OnPhone>
    ) : null,
    aside: applications ? (
      <OnLarge>
        {sent ? (
          <Sent application={sent} />
        ) : lockedReason ? (
          <LockedButton label="Apply" reason={lockedReason} />
        ) : (
          <View className="gap-3.5">
            <Text kind="section" role="heading" aria-level={3}>
              Apply
            </Text>
            <ApplyFields form={form} />
            <Button label="Send application" busyLabel="Sending" onPress={form.send} />
          </View>
        )}
      </OnLarge>
    ) : null,
  };
}

/** What this person sent, and where it stands. */
function Sent({ application }: { application: Application }) {
  return (
    <View className="gap-2.5 rounded-2xl border border-line bg-card p-3.5 web:md:rounded-xl">
      <View className="flex-row items-center gap-2">
        <Text kind="strong" className="mr-auto shrink">
          You applied {timeAgoInText(application.appliedAt)}
        </Text>
        <StatusTag of="application" value={application.status} />
      </View>
      {application.note ? (
        <Text tone="quiet" selectable>
          {application.note}
        </Text>
      ) : null}
      {application.status === "submitted" ? (
        <Text kind="help" tone="faint">
          You get a notification when they look at it.
        </Text>
      ) : null}
    </View>
  );
}

/** For whoever posted it: the people who applied, and what comes next by where the job stands. */
function useOwnJob(job: Job | undefined, applications: Application[] | undefined): Part {
  const me = useMe();
  const client = useQueryClient();
  const [pickedId, setPickedId] = useState<string>();
  const layout = useLayout();
  const refresh = () => client.invalidateQueries({ queryKey: jobKeys.all });
  const extending = useExtendSheet({
    // One without a last day is extended from today.
    deadline: job ? (job.deadline ?? job.createdAt) : undefined,
    note: "Everyone who applied stays on the list.",
    done: "People can apply until",
    onExtend: async (deadline) => {
      if (!job) return;
      await extendDeadline(job.id, deadline);
      await refresh();
    },
  });
  if (!job) return NOTHING;

  const go = async (save: () => Promise<void>, done: string): Promise<boolean> => {
    try {
      await save();
      toast.success(done);
      await refresh();
      return true;
    } catch (error) {
      toast.error(toAppError(error).message, { label: "Try again", onPress: () => void go(save, done) });
      return false;
    }
  };
  const count = applications?.length ?? 0;
  const some = `${count} ${count === 1 ? "applicant" : "applicants"}`;
  const isOver = !!job.deadline && timeLeft(job.deadline).state === "over";

  const edit: PageAction = {
    label: "Edit",
    icon: "pencil-outline",
    kind: "menu",
    onPress: () => router.push(`/jobs/new?id=${job.id}` as Href),
  };
  const extend: PageAction = { label: "Extend deadline", icon: "clock-plus-outline", kind: "menu", onPress: extending.ask };
  const close: PageAction = {
    label: "Close job",
    icon: "lock-outline",
    kind: "menu",
    onPress: async () => {
      const isSure = await confirm({
        title: "Close this job?",
        message: count
          ? `Nobody else can apply. You keep the ${some}, and can still answer them.`
          : "Nobody can apply any more. You can open it again.",
        confirmLabel: "Close it",
      });
      if (isSure) await go(() => setStatus(job.id, "closed"), "Job closed");
    },
  };
  const reopen: PageAction = {
    label: "Open again",
    icon: "lock-open-outline",
    kind: "menu",
    onPress: () => (isOver ? extending.ask() : go(() => setStatus(job.id, "open"), "Job open again")),
  };
  const remove: PageAction = {
    label: "Delete job",
    icon: "trash-can-outline",
    kind: "menu",
    isDanger: true,
    onPress: async () => {
      const isSure = await confirm({
        title: "Delete this job?",
        message: count ? `It goes away for everyone, with the ${some}. They aren't told.` : "It can't be brought back.",
        confirmLabel: "Delete",
        cancelLabel: "Keep it",
        destructive: true,
      });
      if (isSure && (await go(() => deleteJob(job.id), "Job deleted"))) router.replace("/jobs?view=mine" as Href);
    },
  };
  const steps: Record<Job["status"], PageAction[]> = {
    open: [edit, extend, close],
    expired: [edit, extend, close],
    closed: [reopen],
    cancelled: [reopen],
  };
  // On a tablet the panel comes under the job, too far from the list to pick into.
  const isBeside = layout === "pc" || layout === "large";
  const picked = isBeside
    ? (applications?.find((application) => application.id === pickedId) ?? applications?.[0])
    : undefined;

  return {
    hasMain: !!picked && ["submitted", "reviewing", "shortlisted"].includes(picked.status),
    actions: [share(job), ...(job.status === "open" ? sendInChat(me, linkJob(job)) : []), ...(job.isRemoved ? [] : [...steps[job.status], remove])],
    lead: applications ? (
      <Applicants
        job={job}
        applications={applications}
        pickedId={picked?.id}
        isBeside={isBeside}
        onPick={setPickedId}
      />
    ) : null,
    aside: picked ? <Picked job={job} application={picked} /> : null,
    sheet: extending.sheet,
  };
}

/** The one that is picked in the list, with what can be done next. */
function Picked({ job, application }: { job: Job; application: Application }) {
  const steps = useSteps(job)(application);
  const menu = steps.filter((step) => step.kind === "menu");
  // The blue one first: they stand under each other here.
  const buttons = steps.filter((step) => step.kind !== "menu").reverse();
  return (
    <View className="gap-4">
      <ApplicantDetails application={application} />
      <View className="gap-2.5">
        {buttons.map(({ label, icon, kind, busyLabel, onPress }) => (
          <Button
            key={label}
            label={label}
            icon={icon}
            kind={kind === "danger" || kind === "outline" ? kind : "main"}
            busyLabel={busyLabel}
            onPress={onPress}
          />
        ))}
        {menu.map(({ label, onPress }) => (
          <Button key={label} label={label} kind="plain" onPress={onPress} />
        ))}
        <Text kind="help" tone="faint">
          They get a notification at every step.
        </Text>
      </View>
    </View>
  );
}
