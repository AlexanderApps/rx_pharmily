import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { mergePages, olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { titleOf } from "@/shared/utils/search-text";
import type {
  ConsultCategory,
  ConsultFormat,
  ConsultStatus,
  PharmacistQuestionCategory,
  PharmacistQuestionStatus,
  ReportStatus,
  ReportType,
} from "./types/help.types";
import { ADVICE_ABOUT, QUESTION_ABOUT, REPORT_ABOUT, TALK_BY, wordFor, type AskedType } from "./words";

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const FIRST_CATEGORY = "Getting Started";

/** The answers the admins wrote, what newcomers need first. */
export const useFaq = () =>
  useQuery({
    queryKey: ["faq"],
    queryFn: async ({ signal }) => {
      const items = await run<FaqItem[]>(
        "answers",
        supabase.from("faq_items").select("id, question, answer, category").order("category").order("question").abortSignal(signal),
      );
      return [...items.filter((item) => item.category === FIRST_CATEGORY), ...items.filter((item) => item.category !== FIRST_CATEGORY)];
    },
    staleTime: 60 * 60_000,
  });

/** Something this person asked or reported, as the list shows it. */
export interface AskedItem {
  type: AskedType;
  id: string;
  title: string;
  note: string;
  status: string;
  createdAt: string;
}

/** What someone wrote back. */
export interface Answer {
  id: string;
  name: string;
  text: string;
  createdAt: string;
  /** Empty for the ones that were written before the database kept it, all by admins. */
  senderId: string | null;
}

export interface Asked extends AskedItem {
  text: string;
  /** Oldest first. Nothing is written back about a report. */
  answers: Answer[];
  facts: { label: string; value: string }[];
  /** When they agreed to talk. */
  meetsAt: string | null;
}

interface AnswerRow {
  id: string;
  message: string;
  created_at: string;
  pharmacist_name?: string;
  consultant_name?: string;
  sender_id?: string | null;
}

export interface QuestionRow {
  id: string;
  category: PharmacistQuestionCategory;
  medication_name: string | null;
  question: string;
  status: PharmacistQuestionStatus;
  created_at: string;
  /** One at most, so the server gives the row itself and not a list. */
  answers?: AnswerRow | AnswerRow[] | null;
}

export interface AdviceRow {
  id: string;
  code: string;
  category: ConsultCategory;
  subject: string;
  description: string;
  preferred_format: ConsultFormat;
  status: ConsultStatus;
  scheduled_at: string | null;
  created_at: string;
  answers?: AnswerRow[];
}

export interface ReportRow {
  id: string;
  type: ReportType;
  subject: string;
  description: string;
  reported_user: string | null;
  status: ReportStatus;
  created_at: string;
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export const toQuestion = (row: QuestionRow): AskedItem => ({
  type: "question",
  id: row.id,
  title: row.medication_name?.trim() || titleOf(row.question, "Your question"),
  note: row.medication_name?.trim() ? oneLine(row.question) : wordFor(QUESTION_ABOUT, row.category),
  status: row.status,
  createdAt: row.created_at,
});

export const toAdvice = (row: AdviceRow): AskedItem => ({
  type: "advice",
  id: row.id,
  title: row.subject,
  note: oneLine(row.description),
  status: row.status,
  createdAt: row.created_at,
});

export const toReport = (row: ReportRow): AskedItem => ({
  type: "report",
  id: row.id,
  title: row.subject,
  note: wordFor(REPORT_ABOUT, row.type),
  status: row.status,
  createdAt: row.created_at,
});

const toAnswers = (rows: AnswerRow | AnswerRow[] | null | undefined): Answer[] =>
  (Array.isArray(rows) ? rows : rows ? [rows] : [])
    .map((row) => ({ id: row.id, name: row.pharmacist_name ?? row.consultant_name ?? "RxPharmily", text: row.message, createdAt: row.created_at, senderId: row.sender_id ?? null }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export const fullQuestion = (row: QuestionRow): Asked => ({
  ...toQuestion(row),
  text: row.question,
  answers: toAnswers(row.answers),
  facts: [
    { label: "About", value: wordFor(QUESTION_ABOUT, row.category) },
    ...(row.medication_name?.trim() ? [{ label: "Medicine", value: row.medication_name.trim() }] : []),
  ],
  meetsAt: null,
});

export const fullAdvice = (row: AdviceRow): Asked => ({
  ...toAdvice(row),
  text: row.description,
  answers: toAnswers(row.answers),
  facts: [
    { label: "About", value: wordFor(ADVICE_ABOUT, row.category) },
    { label: "Talk by", value: wordFor(TALK_BY, row.preferred_format) },
    { label: "Number", value: row.code },
  ],
  meetsAt: row.scheduled_at,
});

export const fullReport = (row: ReportRow): Asked => ({
  ...toReport(row),
  text: row.description,
  answers: [],
  facts: [
    { label: "About", value: wordFor(REPORT_ABOUT, row.type) },
    ...(row.reported_user?.trim() ? [{ label: "Who", value: row.reported_user.trim() }] : []),
  ],
  meetsAt: null,
});

const QUESTION = "id, category, medication_name, question, status, created_at";
const ADVICE = "id, code, category, subject, description, preferred_format, status, scheduled_at, created_at";
const REPORT = "id, type, subject, description, reported_user, status, created_at";

export const OPEN_ADVICE: readonly string[] = ["pending", "accepted"] satisfies ConsultStatus[];

/** With what was written back. */
export const FULL_COLUMNS: Record<AskedType, string> = {
  question: `${QUESTION}, answers:pharmacist_answers(id, pharmacist_name, message, created_at)`,
  advice: `${ADVICE}, answers:consult_responses(id, consultant_name, message, created_at, sender_id)`,
  report: REPORT,
};

export const TABLES: Record<AskedType, string> = { question: "pharmacist_questions", advice: "consult_requests", report: "report_tickets" };

export const helpKeys = {
  all: (userId: string) => ["help", userId] as const,
  list: (userId: string, type: AskedType | null) => [...helpKeys.all(userId), "list", type] as const,
  one: (userId: string, type: AskedType, id: string) => [...helpKeys.all(userId), "one", type, id] as const,
};

export const askedHref = (type?: AskedType, id?: string) => `/help/record${type && id ? `?type=${type}&id=${id}` : ""}` as Href;

// An admin can read everyone's, so these ask for their own.

async function pageOf<Row extends { id: string; created_at: string }>(
  type: AskedType,
  columns: string,
  map: (row: Row) => AskedItem,
  userId: string,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<AskedItem>> {
  let query = supabase
    .from(TABLES[type])
    .select(columns)
    .eq("created_by", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor));
  return toPage(await run<Row[]>(TABLES[type], query.abortSignal(signal).overrideTypes<Row[], { merge: false }>()), map);
}

/** What they asked and reported, newest first. All three kinds when no type is given. */
export async function fetchAsked(
  userId: string,
  type: AskedType | null,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<AskedItem>> {
  const pages = await Promise.all([
    ...(!type || type === "question" ? [pageOf<QuestionRow>("question", QUESTION, toQuestion, userId, cursor, signal)] : []),
    ...(!type || type === "advice" ? [pageOf<AdviceRow>("advice", ADVICE, toAdvice, userId, cursor, signal)] : []),
    ...(!type || type === "report" ? [pageOf<ReportRow>("report", REPORT, toReport, userId, cursor, signal)] : []),
  ]);
  return mergePages(pages);
}

export const useAsked = (userId: string, type: AskedType, id: string | undefined) =>
  useQuery({
    queryKey: helpKeys.one(userId, type, id ?? ""),
    queryFn: async ({ signal }): Promise<Asked> => {
      const one = async <Row,>(map: (row: Row) => Asked) => {
        const query = supabase.from(TABLES[type]).select(FULL_COLUMNS[type]).eq("id", id ?? "").eq("created_by", userId).limit(1);
        const [row] = await run<Row[]>(type, query.abortSignal(signal).overrideTypes<Row[], { merge: false }>());
        if (!row) throw new AppError("not-found", `${type}: no such record`);
        return map(row);
      };
      if (type === "question") return one(fullQuestion);
      if (type === "advice") return one(fullAdvice);
      return one(fullReport);
    },
    enabled: !!id,
    // Someone may be answering right now.
    refetchInterval: ({ state }) => (type === "advice" && OPEN_ADVICE.includes(state.data?.status ?? "") ? 30_000 : false),
  });

export const refreshAsked = (client: QueryClient, userId: string) => client.invalidateQueries({ queryKey: helpKeys.all(userId) });

export const sendQuestion = (id: string, userId: string, about: PharmacistQuestionCategory, medicine: string, question: string) =>
  addRow("pharmacist_questions", "new question", {
    id,
    category: about,
    medication_name: medicine.trim() || null,
    question: question.trim(),
    created_by: userId,
  });

export const sendAdvice = (id: string, userId: string, about: ConsultCategory, subject: string, text: string, by: ConsultFormat) =>
  addRow("consult_requests", "new request for advice", {
    id,
    // Two people who send at the same moment need two codes.
    code: `CON-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`,
    category: about,
    subject: subject.trim(),
    description: text.trim(),
    preferred_format: by,
    created_by: userId,
  });

export const sendReport = (id: string, userId: string, about: ReportType, subject: string, text: string, person: string) =>
  addRow("report_tickets", "new report", {
    id,
    type: about,
    subject: subject.trim(),
    description: text.trim(),
    reported_user: (about === "user" && person.trim()) || null,
    created_by: userId,
  });

/** The server signs it with the name of whoever writes. */
export const writeAboutAdvice = (id: string, requestId: string, text: string) =>
  addRow("consult_responses", "write about advice", { id, request_id: requestId, message: text });

export const cancelAdvice = (id: string) => changeRow("consult_requests", "cancel advice", id, { status: "cancelled" }, OPEN_ADVICE);
