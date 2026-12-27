import type { Href } from "expo-router";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { AppName } from "@/shared/ui/app-label";
import type { IconName } from "@/shared/ui/icon";
import { kindOf, kindsIn } from "./kinds";
import { noticeHref } from "./links";
import type { NotificationCategory } from "./types/notifications.types";

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  isNew: boolean;
  app?: AppName;
  icon?: IconName;
  href: Href;
}

interface NoticeRow {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
  link_pathname: string | null;
  link_params: Record<string, string> | null;
}

const COLUMNS = "id, category, title, body, read, created_at, link_pathname, link_params";

export function toNotice(row: NoticeRow): NoticeItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    isNew: !row.read,
    ...kindOf(row.category),
    href: noticeHref({ pathname: row.link_pathname, params: row.link_params }),
  };
}

// Kinds that start switched off. The server only sends them to people who switched them on, and
// has the same list for phones: supabase/functions/send-push/is-wanted.ts.
export const OFF_AT_FIRST = ["rxrfq_new_entry", "donation_new_entry", "mediscope_new_entry", "jobs_new_entry", "rxlink_new_entry"];

/** The kinds this person doesn't want. The server writes them all: no phone rings for these, and the app leaves them out. */
export async function fetchHiddenKinds(userId: string, signal: AbortSignal): Promise<string[]> {
  const rows = await run<{ category: string; enabled: boolean }[]>(
    "notification settings",
    supabase.from("notification_settings").select("category, enabled").eq("user_id", userId).abortSignal(signal),
  );
  return hiddenKinds(rows);
}

export function hiddenKinds(rows: { category: string; enabled: boolean }[]): string[] {
  const chosen = new Map(rows.map((row) => [row.category, row.enabled]));
  return [
    ...OFF_AT_FIRST.filter((kind) => chosen.get(kind) !== true),
    ...rows.filter((row) => !row.enabled && !OFF_AT_FIRST.includes(row.category)).map((row) => row.category),
  ];
}

export const saveChoices = (userId: string, kinds: string[], isOn: boolean) =>
  run(
    "notification settings",
    supabase.from("notification_settings").upsert(kinds.map((category) => ({ user_id: userId, category, enabled: isOn }))),
  );

const list = (kinds: string[]) => `(${kinds.join(",")})`;

export interface NoticeFilter {
  isNew: boolean;
  /** Ids of NOTICE_SECTIONS. */
  sections: string[];
}

export const EVERYTHING: NoticeFilter = { isNew: false, sections: [] };

export async function fetchNotices(
  userId: string,
  hidden: string[],
  { isNew, sections }: NoticeFilter,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<NoticeItem>> {
  const wanted = kindsIn(sections).filter((kind) => !hidden.includes(kind));
  if (sections.length && !wanted.length) return { items: [], next: null };
  let query = supabase
    .from("notifications")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (isNew) query = query.eq("read", false);
  if (wanted.length) query = query.in("category", wanted);
  else if (hidden.length) query = query.not("category", "in", list(hidden));
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<NoticeRow[]>("notifications", query.abortSignal(signal).overrideTypes<NoticeRow[], { merge: false }>());
  return toPage(rows, toNotice);
}

export async function countNewNotices(userId: string, hidden: string[], signal: AbortSignal): Promise<number> {
  let query = supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("read", false);
  if (hidden.length) query = query.not("category", "in", list(hidden));
  return runCount("new notifications", query.abortSignal(signal));
}

export async function markRead(id: string): Promise<void> {
  await run("mark one read", supabase.from("notifications").update({ read: true }).eq("id", id));
}

export const removeNotice = (id: string) => run("remove notification", supabase.from("notifications").delete().eq("id", id));

export async function markAllRead(userId: string): Promise<void> {
  await run("mark all read", supabase.from("notifications").update({ read: true }).eq("user_id", userId).eq("read", false));
}
