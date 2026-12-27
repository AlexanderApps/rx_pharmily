import type { Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { useNames } from "@/features/reference-data/api";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { FilterButton } from "@/shared/ui/filter-button";
import { FilterGroup } from "@/shared/ui/filter-group";
import { FiltersInUse } from "@/shared/ui/filters-in-use";
import { ListHead, noMatch, StatusFilter } from "@/shared/ui/list-head";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import { StatusTag } from "@/shared/ui/status-tag";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Tag } from "@/shared/ui/tag";
import { formatShortDate } from "@/shared/utils/format-date";
import { fetchJobs, fetchMyApplications, fetchMyJobs, JOB_TYPES, jobKeys, type JobFilters, type JobListItem, type MyJob } from "./api";
import type { ApplicationStatus, JobStatus, JobType } from "./types/rxjobs.types";

export type JobView = "browse" | "applied" | "mine";

export const JOB_VIEWS: { value: JobView; label: string }[] = [
  { value: "browse", label: "Browse" },
  { value: "applied", label: "Applied" },
  { value: "mine", label: "My listings" },
];

interface ListProps {
  view: JobView;
  onView: (view: JobView) => void;
  /** The one that is open beside the list. */
  openId?: string;
  onPost?: () => void;
}

/** Search, tabs and filters over one of the three lists. Each list keeps its own search. */
export function JobList(props: ListProps) {
  if (props.view === "applied") return <Applied {...props} />;
  if (props.view === "mine") return <MyJobs {...props} />;
  return <Browse {...props} />;
}

const hrefOf = (view: JobView, id: string) => `/jobs/record?id=${id}${view === "browse" ? "" : `&view=${view}`}` as Href;

const whereOf = ({ company, place }: Pick<JobListItem, "company" | "place">) => [company, place].filter(Boolean).join(", ");

const NO_FILTERS: JobFilters = { types: [], categories: [], isNeededNow: false };
const TYPES = Object.keys(JOB_TYPES) as JobType[];
const NEEDED_NOW = "Needed now";

function Browse({ view, onView, openId }: ListProps) {
  const [text, setText] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const search = useDebounced(text, 300);
  const list = usePagedList(jobKeys.browse(search, filters), (cursor, signal) => fetchJobs(search, filters, cursor, signal));
  const chosen = [
    ...(filters.isNeededNow ? [NEEDED_NOW] : []),
    ...filters.types.map((type) => JOB_TYPES[type]),
    ...filters.categories,
  ];
  const typesIn = (labels: string[]) => TYPES.filter((type) => labels.includes(JOB_TYPES[type]));
  const remove = (name: string) =>
    setFilters({
      isNeededNow: filters.isNeededNow && name !== NEEDED_NOW,
      types: filters.types.filter((type) => JOB_TYPES[type] !== name),
      categories: filters.categories.filter((category) => category !== name),
    });

  return (
    <>
      <ListHead
        views={JOB_VIEWS}
        view={view}
        onView={onView}
        search={<SearchField label="Search role or place" value={text} onChange={setText} />}
        filters={
          <FilterButton
            count={chosen.length}
            onClear={() => setFilters(NO_FILTERS)}
            body={
              <>
                <SwitchRow
                  label={NEEDED_NOW}
                  isOn={filters.isNeededNow}
                  onChange={(isNeededNow) => setFilters({ ...filters, isNeededNow })}
                />
                <FilterGroup
                  label="Type"
                  options={TYPES.map((type) => JOB_TYPES[type])}
                  chosen={filters.types.map((type) => JOB_TYPES[type])}
                  onChange={(labels) => setFilters({ ...filters, types: typesIn(labels) })}
                />
                <FilterGroup
                  label="Category"
                  options={useNames("job_categories")}
                  chosen={filters.categories}
                  onChange={(categories) => setFilters({ ...filters, categories })}
                />
              </>
            }
          />
        }
      />
      {chosen.length ? (
        <View className="px-4 pb-3 web:md:border-b web:md:border-line web:md:px-3 web:md:py-2">
          <FiltersInUse
            filters={chosen.map((name) => ({ key: name, label: name }))}
            onRemove={remove}
            onClear={() => setFilters(NO_FILTERS)}
          />
        </View>
      ) : null}
      <PagedListView
        list={list}
        keyOf={(job) => job.id}
        empty={
          search || chosen.length
            ? noMatch("jobs", () => {
                setText("");
                setFilters(NO_FILTERS);
              })
            : { icon: "briefcase-outline", title: "No open jobs", text: "New ones show here as people post them." }
        }
        renderItem={(job) => (
          <ListRow
            top={JOB_TYPES[job.type] ?? job.type}
            title={job.title}
            note={whereOf(job)}
            strong={job.pay}
            end={job.isNeededNow ? NEEDED_NOW : undefined}
            isSoon={job.isNeededNow}
            isSelected={job.id === openId}
            href={hrefOf(view, job.id)}
          />
        )}
      />
    </>
  );
}

const APPLICATION_STATUSES: ApplicationStatus[] = ["submitted", "reviewing", "shortlisted", "hired", "rejected"];

function Applied({ view, onView, openId }: ListProps) {
  const { id: userId } = useMe();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<ApplicationStatus[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(jobKeys.applied(userId, search, statuses), (cursor, signal) =>
    fetchMyApplications(userId, search, statuses, cursor, signal),
  );
  return (
    <>
      <ListHead
        views={JOB_VIEWS}
        view={view}
        onView={onView}
        search={<SearchField label="Search my applications" value={text} onChange={setText} />}
        filters={
          <StatusFilter
            statuses={APPLICATION_STATUSES}
            words={STATUS_WORDS.application}
            chosen={statuses}
            onChange={setStatuses}
          />
        }
      />
      <PagedListView
        list={list}
        keyOf={(application) => application.id}
        empty={
          search || statuses.length
            ? noMatch("applications", () => {
                setText("");
                setStatuses([]);
              })
            : {
                icon: "send-outline",
                tone: "blue",
                title: "No applications yet",
                text: "Jobs you apply for show here, with where they stand.",
                action: { label: "See the jobs", onPress: () => onView("browse") },
              }
        }
        renderItem={({ job, ...application }) => (
          <ListRow
            top={job ? (JOB_TYPES[job.type] ?? job.type) : "Job closed"}
            title={job?.title ?? `Your application of ${formatShortDate(application.appliedAt)}`}
            note={job ? whereOf(job) : "It is no longer shown"}
            tag={
              application.isRemoved ? (
                <Tag label="Removed" tone="red" icon="alert-circle-outline" />
              ) : (
                <StatusTag of="application" value={application.status} />
              )
            }
            isSelected={application.jobId === openId}
            href={job ? hrefOf(view, application.jobId) : undefined}
          />
        )}
      />
    </>
  );
}

const STATUSES: JobStatus[] = ["open", "closed", "cancelled"];

/** "3 applicants, 1 new", or who was hired once it is over. */
export function applicantsText({ applicants, fresh, hired, status }: Pick<MyJob, "applicants" | "fresh" | "hired" | "status">): string {
  if (!applicants) return status === "open" ? "No applicants yet" : "No applicants";
  const all = `${applicants} ${applicants === 1 ? "applicant" : "applicants"}`;
  return hired ? `${all}, ${hired} hired` : fresh ? `${all}, ${fresh} new` : all;
}

function MyJobs({ view, onView, openId, onPost }: ListProps) {
  const { id: userId } = useMe();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<JobStatus[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(jobKeys.mine(userId, search, statuses), (cursor, signal) =>
    fetchMyJobs(userId, search, statuses, cursor, signal),
  );
  return (
    <>
      <ListHead
        views={JOB_VIEWS}
        view={view}
        onView={onView}
        search={<SearchField label="Search my listings" value={text} onChange={setText} />}
        filters={<StatusFilter statuses={STATUSES} words={STATUS_WORDS.job} chosen={statuses} onChange={setStatuses} />}
      />
      <PagedListView
        list={list}
        keyOf={(job) => job.id}
        empty={
          search || statuses.length
            ? noMatch("listings", () => {
                setText("");
                setStatuses([]);
              })
            : {
                icon: "briefcase-outline",
                tone: "blue",
                title: "No listings yet",
                text: "Post a job, and the people who apply show here.",
                action: onPost && { label: "Post a job", icon: "plus", onPress: onPost },
              }
        }
        renderItem={(job) => (
          <ListRow
            top={JOB_TYPES[job.type] ?? job.type}
            title={job.title}
            note={applicantsText(job)}
            {...(job.status === "open" && !job.isRemoved
              ? { end: job.deadline ? `Apply by ${formatShortDate(job.deadline)}` : undefined }
              : {
                  tag: job.isRemoved ? (
                    <Tag label="Removed" tone="red" icon="alert-circle-outline" />
                  ) : (
                    <StatusTag of="job" value={job.status} />
                  ),
                })}
            isSelected={job.id === openId}
            href={hrefOf(view, job.id)}
          />
        )}
      />
    </>
  );
}
