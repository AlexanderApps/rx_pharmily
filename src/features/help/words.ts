import type { ConsultCategory, ConsultFormat, PharmacistQuestionCategory, ReportType } from "./types/help.types";

/** The three ways to ask someone. */
export type AskedType = "question" | "advice" | "report";

interface AskedWords {
  /** In the list, before the day. */
  label: string;
  /** Over the tab. */
  tab: string;
  /** What the form is called, and the button that opens it. */
  title: string;
  /** "Asked a pharmacist today" */
  did: string;
}

export const ASKED: Record<AskedType, AskedWords> = {
  question: { label: "Pharmacist", tab: "Pharmacist", title: "Ask a pharmacist", did: "Asked a pharmacist" },
  advice: { label: "Advice", tab: "Advice", title: "Get advice", did: "Asked for advice" },
  report: { label: "Report", tab: "Reports", title: "Report something", did: "Reported" },
};

export const ASKED_TYPES = Object.keys(ASKED) as AskedType[];

/** Never waits in a list. Someone who picks it is told to call at once, and nothing is sent. */
export const EMERGENCY: PharmacistQuestionCategory = "Overdose / Emergency";

export const QUESTION_ABOUT: { value: PharmacistQuestionCategory; label: string }[] = [
  { value: "Drug Interaction", label: "Mixing medicines" },
  { value: "Dosage & Administration", label: "How to take it" },
  { value: "Side Effects", label: "Side effects" },
  { value: "General", label: "Something else" },
  { value: EMERGENCY, label: "Overdose or poisoning" },
];

export const ADVICE_ABOUT: { value: ConsultCategory; label: string }[] = [
  { value: "New Facility Setup", label: "Setting up a facility" },
  { value: "Regulatory Advice", label: "Rules and licences" },
  { value: "Procurement Trends", label: "Buying and suppliers" },
  { value: "Career Pivoting", label: "A change of career" },
  { value: "Other", label: "Something else" },
];

export const TALK_BY: { value: ConsultFormat; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "call", label: "Call" },
  { value: "in_person", label: "In person" },
];

export const REPORT_ABOUT: { value: ReportType; label: string; full: string }[] = [
  { value: "bug", label: "The app", full: "A problem in the app" },
  { value: "user", label: "A person", full: "A person" },
  { value: "content", label: "A post", full: "A post" },
  { value: "other", label: "Other", full: "Something else" },
];

/** What people see for a value from the database. One that was added later shows as itself. */
export const wordFor = (options: { value: string; label: string; full?: string }[], value: string): string => {
  const option = options.find((one) => one.value === value);
  return option?.full ?? option?.label ?? value;
};
