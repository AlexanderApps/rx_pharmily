import type { Href } from "expo-router";
import { fetchDonationsById, donationTitle, isAvailable } from "@/features/donations/api";
import { fetchSearchesById } from "@/features/mediscope/api";
import { fetchJobsById } from "@/features/rxjobs/api";
import { fetchRequestsById } from "@/features/rxrfqs/api";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { AppName } from "@/shared/ui/app-label";
import { statusWord, type StatusWord } from "@/shared/ui/status-words";
import { amountText } from "@/shared/utils/amount";
import { formatShortDate } from "@/shared/utils/format-date";
import { searchPattern } from "@/shared/utils/search-text";
import { closesIn } from "@/shared/utils/time-left";
import type { BookmarkContentType } from "./types/bookmarks.types";

/** The section each kind is from. */
export const BOOKMARK_SECTIONS: Record<BookmarkContentType, { app: AppName; label: string; path: string }> = {
  rxrfq: { app: "rfq", label: "RxRFQs", path: "/rfqs/record" },
  mediscope: { app: "mediscope", label: "MediScope", path: "/mediscope/record" },
  donation: { app: "donation", label: "Donations", path: "/donations/record" },
  job: { app: "job", label: "RxJobs", path: "/jobs/record" },
};

export const sectionHref = (type: BookmarkContentType, id: string) =>
  `${BOOKMARK_SECTIONS[type].path}?id=${encodeURIComponent(id)}` as Href;

/** What is known of a bookmarked record as it is now. */
export interface Live {
  code?: string;
  title: string;
  who: string;
  /** While it is open: when it closes, or what is left. */
  end?: string;
  isSoon?: boolean;
  /** Once it isn't. */
  tag?: StatusWord;
}

/** One bookmark, with the record as it is now. */
export interface BookmarkItem extends Live {
  id: string;
  type: BookmarkContentType;
  contentId: string;
  savedAt: string;
  /** Closed, deleted or not shown to this person any more. What was saved with it is shown instead. */
  isGone: boolean;
}

const REMOVED: StatusWord = { label: "Removed", tone: "red", icon: "alert-circle-outline" };
const GONE: StatusWord = { label: "Not shown", tone: "grey", icon: "eye-off-outline" };

const where = (...parts: string[]) => parts.filter(Boolean).join(", ");

/** Each section's records as they are now, by id. */
export const LIVE: Record<BookmarkContentType, (ids: string[], signal: AbortSignal) => Promise<[string, Live][]>> = {
  rxrfq: async (ids, signal) =>
    (await fetchRequestsById(ids, signal)).map((one) => [
      one.id,
      {
        code: one.code,
        title: one.title,
        who: `${one.facilityName} · ${one.itemCount} ${one.itemCount === 1 ? "item" : "items"}`,
        ...(one.isRemoved
          ? { tag: REMOVED }
          : one.status === "published"
            ? closesIn(one.deadline)
            : { tag: statusWord("rxrfq", one.status) }),
      },
    ]),
  mediscope: async (ids, signal) =>
    (await fetchSearchesById(ids, signal)).map((one) => [
      one.id,
      {
        code: one.code,
        title: one.product,
        who: where(one.facilityName, one.facilityLocation),
        ...(one.isRemoved
          ? { tag: REMOVED }
          : one.status === "published"
            ? closesIn(one.deadline)
            : { tag: statusWord("mediscope", one.status) }),
      },
    ]),
  donation: async (ids, signal) =>
    (await fetchDonationsById(ids, signal)).map((one) => {
      const left = one.items.filter((item) => isAvailable(item));
      const [first] = left;
      return [
        one.id,
        {
          code: one.code,
          title: donationTitle(one),
          who: where(one.facilityName, one.facilityLocation),
          ...(one.isRemoved
            ? { tag: REMOVED }
            : one.status !== "opened"
              ? { tag: statusWord("donation", one.status) }
              : {
                  end: !first
                    ? "Nothing left"
                    : left.length > 1
                      ? `${left.length} things left`
                      : `${amountText(first.quantity, first.unit)} left`,
                }),
        },
      ];
    }),
  job: async (ids, signal) =>
    (await fetchJobsById(ids, signal)).map((one) => {
      const isSoon = !!one.deadline && closesIn(one.deadline).isSoon;
      return [
        one.id,
        {
          title: one.title,
          who: where(one.company, one.place),
          ...(one.isRemoved
            ? { tag: REMOVED }
            : one.status !== "open"
              ? { tag: statusWord("job", one.status) }
              : { end: one.deadline ? `Apply by ${formatShortDate(one.deadline)}` : undefined, isSoon }),
        },
      ];
    }),
};

interface BookmarkRow {
  id: string;
  content_type: BookmarkContentType;
  content_id: string;
  code: string | null;
  title: string;
  subtitle: string | null;
  created_at: string;
}

export function toBookmark(row: BookmarkRow, live: Live | undefined): BookmarkItem {
  return {
    id: row.id,
    type: row.content_type,
    contentId: row.content_id,
    savedAt: row.created_at,
    isGone: !live,
    ...(live ?? { code: row.code ?? undefined, title: row.title, who: row.subtitle ?? "", tag: GONE }),
  };
}

/** This person's bookmarks, the last saved first. The records themselves are asked for by section. */
export async function fetchBookmarks(
  userId: string,
  text: string,
  type: BookmarkContentType | null,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<BookmarkItem>> {
  const pattern = searchPattern(text);
  let query = supabase
    .from("bookmarks")
    .select("id, content_type, content_id, code, title, subtitle, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (type) query = query.eq("content_type", type);
  if (pattern) query = query.or(["title", "subtitle", "code"].map((column) => `${column}.ilike."${pattern}"`).join(","));
  if (cursor) query = query.or(olderThan(cursor));
  const { items: rows, next } = toPage(
    await run<BookmarkRow[]>("bookmarks", query.abortSignal(signal).overrideTypes<BookmarkRow[], { merge: false }>()),
    (row) => row,
  );

  const types = [...new Set(rows.map((row) => row.content_type))];
  const live = new Map(
    await Promise.all(
      types.map(async (one) => {
        const ids = rows.filter((row) => row.content_type === one).map((row) => row.content_id);
        return [one, new Map(await LIVE[one](ids, signal))] as const;
      }),
    ),
  );
  return { items: rows.map((row) => toBookmark(row, live.get(row.content_type)?.get(row.content_id))), next };
}

export const bookmarkKeys = {
  all: (userId: string) => ["bookmarks", userId] as const,
  list: (userId: string, text: string, type: BookmarkContentType | null) =>
    [...bookmarkKeys.all(userId), "list", text, type] as const,
};
