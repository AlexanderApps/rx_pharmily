import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import {
  FULL_COLUMNS,
  fullAdvice,
  fullQuestion,
  fullReport,
  OPEN_ADVICE,
  TABLES,
  toAdvice,
  toQuestion,
  toReport,
  type AdviceRow,
  type Asked,
  type AskedItem,
  type QuestionRow,
  type ReportRow,
} from "@/features/help/api";
import type { AskedType } from "@/features/help/words";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { mergePages, olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { adviceThatWaits } from "../queues";

/** One in the list, with who asked. Its day is since when it waits. */
export interface HelpItem extends AskedItem {
  person: string;
}

export interface HelpCase extends Asked {
  personId: string;
  person: string;
  /** Which app and phone, for a report. The app adds it. */
  device: string | null;
  /** How many reports this person sent, with this one. */
  reportCount: number;
}

export const helpAdminKeys = {
  list: (type: AskedType | null, isDone: boolean) => ["admin", "help", "list", type, isDone],
  one: (type: AskedType, id: string) => ["admin", "help", "one", type, id],
};

export const helpAdminHref = (type?: AskedType, id?: string) => `/admin/help/record${type && id ? `?type=${type}&id=${id}` : ""}` as Href;

type Row = (QuestionRow | AdviceRow | ReportRow) & { person: { id: string; full_name: string } | null; waits_since?: string | null };

const ITEM_COLUMNS: Record<AskedType, string> = {
  question: "id, category, medication_name, question, status, created_at",
  advice: "id, code, category, subject, description, preferred_format, status, scheduled_at, created_at, waits_since",
  report: "id, type, subject, description, reported_user, status, created_at",
};
const PERSON = "person:profiles!created_by(id, full_name)";

export function toHelpItem(type: AskedType, row: Row): HelpItem {
  const item =
    type === "question" ? toQuestion(row as QuestionRow) : type === "advice" ? toAdvice(row as AdviceRow) : toReport(row as ReportRow);
  return { ...item, person: row.person?.full_name ?? "Someone" };
}

const kinds = (type: AskedType | null): AskedType[] => (type ? [type] : ["question", "advice", "report"]);

const MOST = 100;

async function fetchWaiting(type: AskedType | null, signal: AbortSignal): Promise<Page<HelpItem>> {
  const lists = await Promise.all(
    kinds(type).map(async (kind) => {
      const columns = `${ITEM_COLUMNS[kind]}, ${PERSON}`;
      const query =
        kind === "advice"
          ? adviceThatWaits(columns)
          : supabase
              .from(TABLES[kind])
              .select(columns)
              .in("status", kind === "question" ? ["pending"] : ["submitted", "in_review"])
              .order("created_at");
      const rows = await run<Row[]>(`${kind} waiting`, query.limit(MOST).abortSignal(signal).overrideTypes<Row[], { merge: false }>());
      return rows.map((row) => ({ ...toHelpItem(kind, row), createdAt: row.waits_since ?? row.created_at }));
    }),
  );
  return { items: lists.flat().sort((a, b) => a.createdAt.localeCompare(b.createdAt)), next: null };
}

/** What was answered or closed, and the talks where an admin wrote last. */
async function fetchDone(type: AskedType | null, cursor: Cursor | null, signal: AbortSignal): Promise<Page<HelpItem>> {
  return mergePages(
    await Promise.all(
      kinds(type).map(async (kind) => {
        let query = supabase.from(TABLES[kind]).select(`${ITEM_COLUMNS[kind]}, ${PERSON}`);
        if (kind === "question") query = query.in("status", ["answered", "closed"]);
        else if (kind === "report") query = query.in("status", ["resolved", "dismissed"]);
        else query = query.or("status.in.(completed,cancelled),waits_since.is.null");
        if (cursor) query = query.or(olderThan(cursor));
        const rows = await run<Row[]>(
          `${kind} done`,
          query
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(PAGE_SIZE + 1)
            .abortSignal(signal)
            .overrideTypes<Row[], { merge: false }>(),
        );
        return toPage(rows, (row) => toHelpItem(kind, row));
      }),
    ),
  );
}

export const fetchHelp = (type: AskedType | null, isDone: boolean, cursor: Cursor | null, signal: AbortSignal) =>
  isDone ? fetchDone(type, cursor, signal) : fetchWaiting(type, signal);

/** The app adds a last line to every report: "RxPharmily 2.0.0, Pixel 8, android 36". */
export function splitDevice(text: string): { text: string; device: string | null } {
  const [, words, device] = /^([\s\S]*?)\n\n(RxPharmily \d[^\n]*)$/.exec(text.trim()) ?? [];
  return device ? { text: words.trim(), device } : { text, device: null };
}

/** Looks for new messages by itself while a talk is open. */
export const useHelpCase = (type: AskedType | undefined, id: string | undefined) =>
  useQuery({
    queryKey: helpAdminKeys.one(type ?? "question", id ?? ""),
    queryFn: async ({ signal }): Promise<HelpCase> => {
      const kind = type ?? "question";
      const query = supabase.from(TABLES[kind]).select(`${FULL_COLUMNS[kind]}, ${PERSON}`).eq("id", id ?? "").limit(1);
      const [row] = await run<Row[]>(kind, query.abortSignal(signal).overrideTypes<Row[], { merge: false }>());
      if (!row) throw new AppError("not-found", `${kind}: no such record`);
      const asked =
        kind === "question" ? fullQuestion(row as QuestionRow) : kind === "advice" ? fullAdvice(row as AdviceRow) : fullReport(row as ReportRow);
      const personId = row.person?.id ?? "";
      const reportCount =
        kind === "report"
          ? await runCount(
              "reports by this person",
              supabase.from(TABLES.report).select("id", { count: "exact", head: true }).eq("created_by", personId).abortSignal(signal),
            )
          : 0;
      return {
        ...asked,
        ...(kind === "report" ? splitDevice(asked.text) : { device: null }),
        reportCount,
        personId,
        person: row.person?.full_name ?? "Someone",
      };
    },
    enabled: !!type && !!id,
    refetchInterval: ({ state }) => (type === "advice" && OPEN_ADVICE.includes(state.data?.status ?? "") ? 30_000 : false),
  });

/** There is one answer to a question. The server marks the question as answered. */
export const answerQuestion = (id: string, questionId: string, name: string, text: string) =>
  addRow("pharmacist_answers", "answer question", { id, question_id: questionId, pharmacist_name: name.trim(), message: text.trim() });

export const closeQuestion = (id: string) => changeRow("pharmacist_questions", "close question", id, { status: "closed" }, ["pending"]);

export const giveAdvice = (id: string, requestId: string, name: string, text: string) =>
  addRow("consult_responses", "give advice", { id, request_id: requestId, consultant_name: name, message: text });

export const planAdvice = (id: string, at: Date) =>
  run("plan a talk", supabase.rpc("plan_advice", { p_request_id: id, p_at: at.toISOString() }));

export const finishAdvice = (id: string) => changeRow("consult_requests", "finish advice", id, { status: "completed" }, OPEN_ADVICE);

export const setReport = (id: string, status: "in_review" | "resolved" | "dismissed") =>
  changeRow("report_tickets", "report", id, { status }, ["submitted", "in_review"]);
