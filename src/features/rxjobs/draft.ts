import dayjs from "dayjs";
import { newId } from "@/shared/utils/new-id";
import type { Job } from "./api";
import type { JobType } from "./types/rxjobs.types";

/** Who is hiring: a facility or organization that is registered, or only a name. */
export type Employer = { kind: "facility" | "organization"; id: string } | { kind: "other"; name: string };

/** A job while it is being written. */
export interface Draft {
  id: string;
  title: string;
  employer: Employer | null;
  place: string;
  type: JobType | null;
  pay: string;
  /** The end of the last day to apply. Only jobs from the previous app can be without. */
  deadline: Date | null;
  about: string;
  /** One on each line. */
  requirements: string;
  categories: string[];
  isNeededNow: boolean;
}

export const endOfDay = (day: Date) => dayjs(day).hour(23).minute(59).second(0).millisecond(0).toDate();

export const newDraft = (now = new Date()): Draft => ({
  id: newId(),
  title: "",
  employer: null,
  place: "",
  type: null,
  pay: "",
  deadline: endOfDay(dayjs(now).add(30, "day").toDate()),
  about: "",
  requirements: "",
  categories: [],
  isNeededNow: false,
});

export const draftOf = (job: Job): Draft => ({
  id: job.id,
  title: job.title,
  employer: job.employer,
  place: job.place,
  type: job.type,
  pay: job.pay,
  deadline: job.deadline ? new Date(job.deadline) : null,
  about: job.about,
  requirements: job.requirements.join("\n"),
  categories: job.categories,
  isNeededNow: job.isNeededNow,
});

/** The lines as a list, without the dashes and dots people paste along. */
export const requirementsOf = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-–•*·]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);

export type DraftField = "title" | "employer" | "place" | "type" | "pay" | "deadline" | "about" | "requirements";
export type Missing = Partial<Record<DraftField, string>>;

/** What has to be put right before others can see it. Empty when it is ready. */
export function whatIsMissing(draft: Draft, now = new Date()): Missing {
  const missing: Missing = {};
  if (!draft.title.trim()) missing.title = "Say what the job is.";
  if (!draft.employer) missing.employer = "Choose who is hiring.";
  else if (draft.employer.kind === "other" && !draft.employer.name.trim()) missing.employer = "Say who is hiring.";
  if (!draft.place.trim()) missing.place = "Say where it is.";
  if (!draft.type) missing.type = "Choose one.";
  if (!draft.pay.trim()) missing.pay = "Say what it pays, such as GHS 350 a day.";
  if (draft.deadline && draft.deadline <= now) missing.deadline = "Choose a day that is still to come.";
  if (!draft.about.trim()) missing.about = "Say what the work is.";
  if (!requirementsOf(draft.requirements).length) missing.requirements = "Ask for at least one thing.";
  return missing;
}

export function checksOf(draft: Draft, now = new Date()): { label: string; state: "done" | "missing" }[] {
  const missing = whatIsMissing(draft, now);
  const count = requirementsOf(draft.requirements).length;
  const check = (label: string, isMissing: boolean) => ({ label, state: isMissing ? "missing" : "done" }) as const;
  return [
    check("Title and who is hiring", !!missing.title || !!missing.employer),
    check("Place, type and pay", !!missing.place || !!missing.type || !!missing.pay),
    check("What the work is", !!missing.about),
    check(count ? `${count} ${count === 1 ? "thing" : "things"} you ask for` : "What you ask for", !count),
    ...(missing.deadline ? [check("The last day to apply has passed", true)] : []),
  ];
}
