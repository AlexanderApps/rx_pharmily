import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { JOB_VIEWS, JobList, type JobView } from "./job-list";
import { useJobRecord } from "./use-job-record";

/** /jobs is the list and /jobs/record the same list with a job open, as for RxRFQs. */
export function JobsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const layout = useLayout();
  const { id, view } = useLocalSearchParams<{ id?: string; view?: string }>();
  const isPhone = layout === "phone";
  const query = view ? `?view=${view}` : "";
  if (!isPhone && !isOnRecord) return <Redirect href={`/jobs/record${query}` as Href} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={`/jobs${query}` as Href} />;
  return (
    <FeatureGate feature="Jobs" title="RxJobs">
      <Jobs id={id} view={JOB_VIEWS.find((one) => one.value === view)?.value ?? "browse"} isOnRecord={isOnRecord} />
    </FeatureGate>
  );
}

function Jobs({ id, view, isOnRecord }: { id?: string; view: JobView; isOnRecord: boolean }) {
  const me = useMe();
  const { record, state, hasMain } = useJobRecord(id);
  const post = () => router.push("/jobs/new" as Href);
  const actions: PageAction[] = can(me, "jobs.post")
    ? [
        {
          label: "Post a job",
          icon: "plus",
          hasIcon: true,
          kind: hasMain ? "outline" : "main",
          onPhone: "header",
          onPress: post,
        },
      ]
    : [];

  return (
    <ListAndRecord
      page={{ title: "RxJobs", actions }}
      listLabel="Jobs"
      list={
        <JobList
          view={view}
          onView={(next) => router.setParams({ view: next === "browse" ? undefined : next })}
          openId={id}
          onPost={actions.length ? post : undefined}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={{ icon: "briefcase-outline", title: "Pick a job", text: "It opens here, beside the list." }}
    />
  );
}
