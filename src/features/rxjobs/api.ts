import { useQuery } from "@tanstack/react-query";
import { professionName } from "@/features/profile/words";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { softDeleteContent } from "@/lib/soft-delete";
import { supabase } from "@/lib/supabase";
import { initials } from "@/shared/ui/avatar";
import { searchPattern } from "@/shared/utils/search-text";
import { requirementsOf, type Draft, type Employer } from "./draft";
import type { ApplicationStatus, JobStatus, JobType, ShownJobStatus } from "./types/rxjobs.types";

/** The words people see for each kind. The database keeps its own. */
export const JOB_TYPES: Record<JobType, string> = {
  "Locum Shift": "Locum shift",
  "Full-Time": "Full time",
  "Part-Time": "Part time",
  "MSL / Industrial": "Industry",
  "Hospital Specialist": "Hospital specialist",
};

/** One job in a list. */
export interface JobListItem {
  id: string;
  title: string;
  type: JobType;
  company: string;
  place: string;
  pay: string;
  isNeededNow: boolean;
  /** The last day to apply, when there is one. */
  deadline: string | null;
  status: ShownJobStatus;
  createdAt: string;
  isRemoved: boolean;
  postedBy: string;
}

/** One of my own, with who applied. */
export interface MyJob extends JobListItem {
  applicants: number;
  /** Not looked at yet. */
  fresh: number;
  hired: number;
}

export interface Job extends JobListItem {
  isVerified: boolean;
  about: string;
  requirements: string[];
  categories: string[];
  employer: Employer;
  removedReason: string | null;
}

export interface Application {
  id: string;
  jobId: string;
  applicantId: string;
  name: string;
  profession: string;
  region: string;
  about: string;
  color: string | null;
  imageUrl: string | null;
  isVerified: boolean;
  note: string;
  status: ApplicationStatus;
  appliedAt: string;
  isRemoved: boolean;
}

export interface MyApplication {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  appliedAt: string;
  isRemoved: boolean;
  /** Missing once the job is closed: the database then shows it to nobody else. */
  job: { title: string; type: JobType; company: string; place: string } | null;
}

export interface JobFilters {
  types: JobType[];
  categories: string[];
  isNeededNow: boolean;
}

/** Nothing in the database closes a job when its last day has passed, so the date decides. */
export const shownStatus = (status: JobStatus, deadline: string | null, now = Date.now()): ShownJobStatus =>
  status === "open" && deadline && new Date(deadline).getTime() <= now ? "expired" : status;

/** "3 applicants, 1 new", or who was hired once it is over. */
export function applicantsText({ applicants, fresh, hired, status }: Pick<MyJob, "applicants" | "fresh" | "hired" | "status">): string {
  if (!applicants) return status === "open" ? "No applicants yet" : "No applicants";
  const all = `${applicants} ${applicants === 1 ? "applicant" : "applicants"}`;
  return hired ? `${all}, ${hired} hired` : fresh ? `${all}, ${fresh} new` : all;
}

// --- Reading ---------------------------------------------------------------------------

interface CompanyRow {
  company_name: string | null;
  facility: { name: string; kyc_status?: string | null } | null;
  organization: { name: string; kyc_status?: string | null } | null;
}

interface ListRow extends CompanyRow {
  id: string;
  title: string;
  job_type: JobType;
  location: string;
  salary_range: string;
  urgency: string;
  application_deadline: string | null;
  status: JobStatus;
  created_at: string;
  is_removed: boolean | null;
  posted_by: string;
}

const COMPANY = "company_name, facility:facilities!facility_id(name, kyc_status), organization:organizations!organization_id(name, kyc_status)";
const LIST_COLUMNS = `id, title, job_type, location, salary_range, urgency, application_deadline, status, created_at, is_removed, posted_by, ${COMPANY}`;

const companyOf = (row: CompanyRow) =>
  row.facility?.name ?? row.organization?.name ?? row.company_name?.trim() ?? "Employer not available";

export const toListItem = (row: ListRow): JobListItem => ({
  id: row.id,
  title: row.title,
  type: row.job_type,
  company: companyOf(row),
  place: row.location.trim(),
  pay: row.salary_range.trim(),
  isNeededNow: row.urgency === "Immediate",
  deadline: row.application_deadline,
  status: shownStatus(row.status, row.application_deadline),
  createdAt: row.created_at,
  isRemoved: !!row.is_removed,
  postedBy: row.posted_by,
});

/** Looks at the role, the place and who is hiring. Those last are other tables, so they go first. */
async function searchFilter(text: string, signal: AbortSignal): Promise<string | null> {
  const pattern = searchPattern(text);
  if (!pattern) return null;
  const find = (table: "facilities" | "organizations") =>
    run<{ id: string }[]>(
      `${table} found`,
      supabase.from(table).select("id").ilike("name", pattern).limit(100).abortSignal(signal),
    );
  const [facilities, organizations] = await Promise.all([find("facilities"), find("organizations")]);
  const ids = (rows: { id: string }[]) => rows.map((row) => row.id).join(",");
  return [
    `title.ilike."${pattern}"`,
    `location.ilike."${pattern}"`,
    `company_name.ilike."${pattern}"`,
    ...(facilities.length ? [`facility_id.in.(${ids(facilities)})`] : []),
    ...(organizations.length ? [`organization_id.in.(${ids(organizations)})`] : []),
  ].join(",");
}

/** The jobs people can still apply for, newest first. */
export async function fetchJobs(
  text: string,
  { types, categories, isNeededNow }: JobFilters,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<JobListItem>> {
  const found = await searchFilter(text, signal);
  let query = supabase
    .from("jobs")
    .select(LIST_COLUMNS)
    .eq("status", "open")
    .eq("is_removed", false)
    .is("deleted_at", null)
    .or(`application_deadline.is.null,application_deadline.gt."${new Date().toISOString()}"`)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (types.length) query = query.in("job_type", types);
  if (categories.length) query = query.overlaps("categories", categories);
  if (isNeededNow) query = query.eq("urgency", "Immediate");
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<ListRow[]>("jobs", query.abortSignal(signal).overrideTypes<ListRow[], { merge: false }>());
  return toPage(rows, toListItem);
}

/** The ones with these ids that this person may see, in no order. */
export async function fetchJobsById(ids: string[], signal: AbortSignal): Promise<JobListItem[]> {
  const rows = await run<ListRow[]>(
    "jobs by id",
    supabase
      .from("jobs")
      .select(LIST_COLUMNS)
      .in("id", ids)
      .is("deleted_at", null)
      .abortSignal(signal)
      .overrideTypes<ListRow[], { merge: false }>(),
  );
  return rows.map(toListItem);
}

interface MyJobRow extends ListRow {
  applications: { status: ApplicationStatus }[];
}

export const toMyJob = (row: MyJobRow): MyJob => ({
  ...toListItem(row),
  applicants: row.applications.length,
  fresh: row.applications.filter((one) => one.status === "submitted").length,
  hired: row.applications.filter((one) => one.status === "hired").length,
});

/** What this person posted. A job belongs to them alone, not to their colleagues. */
export async function fetchMyJobs(
  userId: string,
  text: string,
  statuses: JobStatus[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<MyJob>> {
  const found = await searchFilter(text, signal);
  let query = supabase
    .from("jobs")
    .select(`${LIST_COLUMNS}, applications:job_applications(status)`)
    .eq("posted_by", userId)
    .eq("applications.is_removed", false)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (statuses.length) query = query.in("status", statuses);
  if (found) query = query.or(found);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<MyJobRow[]>("my jobs", query.abortSignal(signal).overrideTypes<MyJobRow[], { merge: false }>());
  return toPage(rows, toMyJob);
}

interface JobRow extends ListRow {
  description: string;
  requirements: string[] | null;
  categories: string[] | null;
  is_custom: boolean;
  facility_id: string | null;
  organization_id: string | null;
  removed_reason: string | null;
}

const JOB_COLUMNS = `${LIST_COLUMNS}, description, requirements, categories, is_custom, facility_id, organization_id, removed_reason`;

function employerOf(row: JobRow): Employer {
  if (row.facility_id) return { kind: "facility", id: row.facility_id };
  if (row.organization_id) return { kind: "organization", id: row.organization_id };
  return { kind: "other", name: row.company_name ?? "" };
}

export const toJob = (row: JobRow): Job => ({
  ...toListItem(row),
  isVerified: (row.facility ?? row.organization)?.kyc_status === "verified",
  about: row.description.trim(),
  requirements: row.requirements ?? [],
  categories: row.categories ?? [],
  employer: employerOf(row),
  removedReason: row.removed_reason,
});

export async function fetchJob(id: string, signal?: AbortSignal): Promise<Job> {
  let query = supabase.from("jobs").select(JOB_COLUMNS).eq("id", id).is("deleted_at", null);
  if (signal) query = query.abortSignal(signal);
  return toJob(await run<JobRow>("one job", query.single().overrideTypes<JobRow, { merge: false }>()));
}

interface ApplicationRow {
  id: string;
  job_id: string;
  applicant_id: string;
  cover_note: string | null;
  applied_at: string;
  status: ApplicationStatus;
  is_removed: boolean | null;
  applicant: {
    full_name: string;
    profession: string | null;
    region: string | null;
    bio: string | null;
    avatar_color: string | null;
    avatar_url: string | null;
    kyc_status: string | null;
  } | null;
}

const APPLICATION_COLUMNS =
  "id, job_id, applicant_id, cover_note, applied_at, status, is_removed, applicant:profiles!applicant_id(full_name, profession, region, bio, avatar_color, avatar_url, kyc_status)";

export const toApplication = (row: ApplicationRow): Application => ({
  id: row.id,
  jobId: row.job_id,
  applicantId: row.applicant_id,
  name: row.applicant?.full_name ?? "Person not available",
  profession: professionName(row.applicant?.profession ?? null),
  region: row.applicant?.region ?? "",
  about: row.applicant?.bio?.trim() ?? "",
  color: row.applicant?.avatar_color ?? null,
  imageUrl: row.applicant?.avatar_url ?? null,
  isVerified: row.applicant?.kyc_status === "verified",
  note: row.cover_note?.trim() ?? "",
  status: row.status,
  appliedAt: row.applied_at,
  isRemoved: !!row.is_removed,
});

/** Everyone who applied, for whoever posted the job, and only their own for the rest. Newest first. */
export async function fetchApplications(jobId: string, signal: AbortSignal): Promise<Application[]> {
  const rows = await run<ApplicationRow[]>(
    "applications",
    supabase
      .from("job_applications")
      .select(APPLICATION_COLUMNS)
      .eq("job_id", jobId)
      .eq("is_removed", false)
      .order("applied_at", { ascending: false })
      .abortSignal(signal)
      .overrideTypes<ApplicationRow[], { merge: false }>(),
  );
  return rows.map(toApplication);
}

interface MyApplicationRow {
  id: string;
  job_id: string;
  created_at: string;
  status: ApplicationStatus;
  is_removed: boolean | null;
  job: (CompanyRow & { title: string; job_type: JobType; location: string }) | null;
}

export const toMyApplication = (row: MyApplicationRow): MyApplication => ({
  id: row.id,
  jobId: row.job_id,
  status: row.status,
  appliedAt: row.created_at,
  isRemoved: !!row.is_removed,
  job: row.job
    ? { title: row.job.title, type: row.job.job_type, company: companyOf(row.job), place: row.job.location.trim() }
    : null,
});

/** What this person applied for, newest first. */
export async function fetchMyApplications(
  userId: string,
  text: string,
  statuses: ApplicationStatus[],
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<MyApplication>> {
  const pattern = searchPattern(text);
  let query = supabase
    .from("job_applications")
    // Searching looks at the job, so applications for one that isn't shown any more drop out.
    .select(
      `id, job_id, created_at:applied_at, status, is_removed, job:jobs!job_id${pattern ? "!inner" : ""}(title, job_type, location, ${COMPANY})`,
    )
    .eq("applicant_id", userId)
    .order("applied_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (pattern) {
    query = query.or(`title.ilike."${pattern}",location.ilike."${pattern}",company_name.ilike."${pattern}"`, {
      referencedTable: "job",
    });
  }
  if (statuses.length) query = query.in("status", statuses);
  if (cursor) query = query.or(olderThan(cursor, "applied_at"));
  const rows = await run<MyApplicationRow[]>(
    "my applications",
    query.abortSignal(signal).overrideTypes<MyApplicationRow[], { merge: false }>(),
  );
  return toPage(rows, toMyApplication);
}

export interface CoverLetter {
  id: string;
  title: string;
  body: string;
}

export const jobKeys = {
  all: ["jobs"] as const,
  browse: (text: string, filters: JobFilters) => [...jobKeys.all, "browse", text, filters] as const,
  mine: (userId: string, text: string, statuses: string[]) => [...jobKeys.all, "mine", userId, text, statuses] as const,
  applied: (userId: string, text: string, statuses: string[]) =>
    [...jobKeys.all, "applied", userId, text, statuses] as const,
  one: (id: string) => [...jobKeys.all, "one", id] as const,
  applications: (id: string) => [...jobKeys.all, "applications", id] as const,
};

export const useJob = (id: string, refetchOnMount: true | "always" = true) =>
  useQuery({
    queryKey: jobKeys.one(id),
    queryFn: ({ signal }) => fetchJob(id, signal),
    enabled: !!id,
    refetchOnMount,
  });

export const useApplications = (jobId: string) =>
  useQuery({
    queryKey: jobKeys.applications(jobId),
    queryFn: ({ signal }) => fetchApplications(jobId, signal),
    enabled: !!jobId,
  });

/** The letters this person keeps in their account, to start a note from. */
export const useCoverLetters = (userId: string, enabled: boolean) =>
  useQuery({
    queryKey: ["cover-letters", userId],
    queryFn: ({ signal }) =>
      run<CoverLetter[]>(
        "cover letters",
        supabase
          .from("cover_letter_templates")
          .select("id, title, body")
          .eq("user_id", userId)
          .order("updated_at", { ascending: false })
          .abortSignal(signal),
      ),
    enabled,
  });

export interface EmployerOption {
  employer: Employer;
  name: string;
  place: string;
}

/** The facilities this person belongs to and the organizations they manage: who they can post for. */
export const useEmployers = (userId: string, facilityIds: string[]) =>
  useQuery({
    queryKey: ["employers", userId, facilityIds],
    queryFn: async ({ signal }): Promise<EmployerOption[]> => {
      const [facilities, organizations] = await Promise.all([
        facilityIds.length
          ? run<{ id: string; name: string; location: string | null }[]>(
              "my facilities",
              supabase.from("facilities").select("id, name, location").in("id", facilityIds).order("name").abortSignal(signal),
            )
          : [],
        run<{ id: string; name: string; headquarters_location: string | null }[]>(
          "my organizations",
          supabase
            .from("organizations")
            .select("id, name, headquarters_location")
            .eq("admin_user_id", userId)
            .is("deleted_at", null)
            .order("name")
            .abortSignal(signal),
        ),
      ]);
      return [
        ...facilities.map(({ id, name, location }) => ({
          employer: { kind: "facility", id } as const,
          name,
          place: location ?? "",
        })),
        ...organizations.map(({ id, name, headquarters_location }) => ({
          employer: { kind: "organization", id } as const,
          name,
          place: headquarters_location ?? "",
        })),
      ];
    },
  });

// --- Changing --------------------------------------------------------------------------

/** People looking for work are told when a new one arrives. */
export async function saveJob(draft: Draft, employerName: string, userId: string, isNew: boolean): Promise<void> {
  const { employer } = draft;
  if (!employer) throw new AppError("other", "no employer");
  const isOther = employer.kind === "other";
  const values = {
    title: draft.title.trim(),
    is_custom: isOther,
    company_name: isOther ? employer.name.trim() : null,
    facility_id: employer.kind === "facility" ? employer.id : null,
    organization_id: employer.kind === "organization" ? employer.id : null,
    // The previous app shows these letters in place of a picture.
    company_logo: initials(isOther ? employer.name : employerName),
    location: draft.place.trim(),
    job_type: draft.type,
    salary_range: draft.pay.trim(),
    requirements: requirementsOf(draft.requirements),
    description: draft.about.trim(),
    urgency: draft.isNeededNow ? "Immediate" : "Standard",
    application_deadline: draft.deadline?.toISOString() ?? null,
    categories: draft.categories,
  };
  const isAdded = isNew && (await addRow("jobs", "post job", { ...values, id: draft.id, posted_by: userId, status: "open" }));
  if (!isAdded) await changeRow("jobs", "save job", draft.id, values);
}

export const setStatus = (id: string, status: JobStatus): Promise<void> =>
  changeRow("jobs", `job ${status}`, id, { status });

/** Also opens one again that expired or was closed. */
export const extendDeadline = (id: string, deadline: Date): Promise<void> =>
  changeRow("jobs", "keep a job open", id, { application_deadline: deadline.toISOString(), status: "open" });

/** Hides it for everyone. */
export async function deleteJob(id: string): Promise<void> {
  if (!(await softDeleteContent("job", id))) throw new AppError("other", "job not deleted");
}

/** The database would take one for a closed job too, so that is checked first. */
export async function sendApplication(id: string, jobId: string, note: string, userId: string): Promise<void> {
  const { status, isRemoved } = await fetchJob(jobId);
  if (status !== "open" || isRemoved) throw new AppError("not-found", "job closed while applying");
  try {
    await addRow("job_applications", "apply", {
      id,
      job_id: jobId,
      applicant_id: userId,
      cover_note: note.trim() || null,
    });
  } catch (error) {
    // One application for each person and job. It got there from another device, or a moment ago.
    if (error instanceof AppError && /job_applications_job_id_applicant_id/.test(error.detail)) return;
    throw error;
  }
}

/** Only from where it stood on this screen, because the applicant is told at every step. */
export const moveApplication = (application: Application, status: ApplicationStatus): Promise<void> =>
  changeRow("job_applications", `applicant ${status}`, application.id, { status }, [application.status]);
