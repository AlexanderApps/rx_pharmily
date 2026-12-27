import type { QueryClient } from "@tanstack/react-query";
import type { Media, MediaType } from "@/features/media/media";
import type { Me } from "@/features/auth/me";
import { DELETED_NAME } from "@/features/people/deleted";
import { professionName } from "@/features/profile/words";
import { addRow, changeRow } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { newId } from "@/shared/utils/new-id";
import { searchPattern } from "@/shared/utils/search-text";
import type { Linked, LinkedType } from "./types/chat.types";

export interface Chat {
  id: string;
  /** With one person, or with everyone at a facility or organization. */
  kind: "person" | "group";
  name: string;
  /** What they are, or who reads along. */
  note: string;
  color: string | null;
  imageUrl: string | null;
  /** Whose picture it shows, to see their profile. Null for a facility or organization. */
  personId: string | null;
  /** The record it was started about. */
  about: Linked | null;
  last: LastMessage | null;
  /** When something last happened, to put the list in order. */
  at: string;
  newCount: number;
  /** Left out of the list: this person deleted it there, or nothing was ever said. */
  isHidden: boolean;
}

export interface LastMessage {
  /** Whole, as the list shows it: "You: Thank you". */
  words: string;
  createdAt: string;
}

export interface Message {
  id: string;
  senderId: string;
  sender: string;
  text: string;
  linked: Linked | null;
  media: Media | null;
  createdAt: string;
  isDeleted: boolean;
}

/** What is needed to tell whose side of a conversation is whose. */
export type Reader = Pick<Me, "id" | "facilities">;

// --- Reading ---------------------------------------------------------------------------

type LinkedColumns<Prefix extends string> = {
  [Column in "id" | "code" | "title" | "subtitle" | "status" as `${Prefix}_${Column}`]: string | null;
} & { [Column in "type" as `${Prefix}_${Column}`]: LinkedType | null };

const linkedColumns = (prefix: string) =>
  ["type", "id", "code", "title", "subtitle", "status"].map((column) => `${prefix}_${column}`).join(", ");

function toLinked(row: Record<string, unknown>, prefix: "context" | "linked_entity"): Linked | null {
  const text = (column: string) => (row[`${prefix}_${column}`] as string | null) ?? "";
  if (!row[`${prefix}_type`] || !row[`${prefix}_id`]) return null;
  return {
    type: text("type") as LinkedType,
    id: text("id"),
    code: text("code"),
    title: text("title"),
    subtitle: text("subtitle"),
    status: text("status"),
  };
}

const fromLinked = (prefix: "context" | "linked_entity", linked: Linked | null) => ({
  [`${prefix}_type`]: linked?.type ?? null,
  [`${prefix}_id`]: linked?.id ?? null,
  [`${prefix}_code`]: linked?.code ?? null,
  [`${prefix}_title`]: linked?.title ?? null,
  [`${prefix}_subtitle`]: linked?.subtitle || null,
  [`${prefix}_status`]: linked?.status ?? null,
});

interface ParticipantRow {
  user_id: string;
  unread_count: number;
  last_read_at: string | null;
  deleted_at: string | null;
  person: {
    full_name: string;
    profession: string | null;
    avatar_color: string | null;
    avatar_url: string | null;
    memberships: { facility_id: string }[];
  } | null;
}

export type ChatRow = LinkedColumns<"context"> & {
  id: string;
  facility_id: string | null;
  organization_id: string | null;
  created_at: string;
  last_message_at: string;
  facility: { name: string } | null;
  organization: { name: string } | null;
  people: ParticipantRow[];
  last: {
    sender_id: string;
    text: string | null;
    created_at: string;
    is_deleted: boolean;
    media_type: MediaType | null;
    linked_entity_title: string | null;
    sender: { full_name: string } | null;
  }[];
};

const CHAT_COLUMNS = `id, facility_id, organization_id, created_at, last_message_at, ${linkedColumns("context")}, facility:facilities!facility_id(name), organization:organizations!organization_id(name), people:conversation_participants(user_id, unread_count, last_read_at, deleted_at, person:profiles!user_id(full_name, profession, avatar_color, avatar_url, memberships:facility_memberships(facility_id))), last:messages(sender_id, text, created_at, is_deleted, media_type, linked_entity_title, sender:profiles!sender_id(full_name))`;

const GONE = "Person not available";

/** Who it is with. For the staff of a facility that someone wrote to, that is whoever wrote. */
function withWhom(row: ChatRow, me: Reader): Pick<Chat, "kind" | "name" | "note" | "color" | "imageUrl" | "personId"> {
  const others = row.people.filter((one) => one.user_id !== me.id);
  const asPerson = (one: ParticipantRow | undefined) => ({
    name: one?.person?.full_name ?? GONE,
    color: one?.person?.avatar_color ?? null,
    imageUrl: one?.person?.avatar_url ?? null,
    personId: one?.person ? one.user_id : null,
  });
  if (row.facility_id) {
    const name = row.facility?.name ?? "Facility not available";
    const group = { kind: "group", name, color: null, imageUrl: null, personId: null } as const;
    if (!me.facilities.some((facility) => facility.id === row.facility_id)) {
      return { ...group, note: "Everyone who works there" };
    }
    const outsider = others.find((one) => !one.person?.memberships.some(({ facility_id }) => facility_id === row.facility_id));
    return outsider
      ? { ...asPerson(outsider), kind: "group", note: `To everyone at ${name}` }
      : { ...group, note: "Your team" };
  }
  if (row.organization_id) {
    const name = row.organization?.name ?? "Organization not available";
    return { kind: "group", name, note: "Everyone in the organization", color: null, imageUrl: null, personId: null };
  }
  return { ...asPerson(others[0]), kind: "person", note: professionName(others[0]?.person?.profession ?? null) };
}

export function toChat(row: ChatRow, me: Reader): Chat {
  const mine = row.people.find((one) => one.user_id === me.id);
  const who = withWhom(row, me);
  const last = row.last[0];
  const isMine = last?.sender_id === me.id;
  const isNew = !!last && !isMine && (!mine?.last_read_at || new Date(last.created_at) > new Date(mine.last_read_at));
  return {
    id: row.id,
    ...who,
    about: toLinked(row, "context"),
    last: last ? { words: `${prefixOf(last, isMine, who.kind)}${wordsOf(last)}`, createdAt: last.created_at } : null,
    at: last?.created_at ?? row.created_at,
    newCount: isNew ? Math.max(1, mine?.unread_count ?? 0) : 0,
    isHidden: !last || (!!mine?.deleted_at && new Date(last.created_at) <= new Date(mine.deleted_at)),
  };
}

const prefixOf = (last: ChatRow["last"][0], isMine: boolean, kind: Chat["kind"]) =>
  isMine ? "You: " : kind === "group" && last.sender ? `${last.sender.full_name.split(" ")[0]}: ` : "";

function wordsOf(last: ChatRow["last"][0]): string {
  if (last.is_deleted) return "Message deleted";
  return last.text?.trim() || last.linked_entity_title || (last.media_type === "video" ? "Video" : "Photo");
}

const selectChats = () =>
  supabase
    .from("conversations")
    .select(CHAT_COLUMNS)
    .order("created_at", { referencedTable: "last", ascending: false })
    .limit(1, { referencedTable: "last" });

const newestFirst = (a: Chat, b: Chat) => (a.at < b.at ? 1 : -1);

/** This person's conversations, the last active first. */
export async function fetchChats(me: Reader, cursor: Cursor | null, signal: AbortSignal): Promise<Page<Chat>> {
  let query = selectChats()
    .order("last_message_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor, "last_message_at"));
  const rows = await run<ChatRow[]>("chats", query.abortSignal(signal).overrideTypes<ChatRow[], { merge: false }>());
  // The cursor goes by when something was last said, not by when the conversation was made.
  const { items, next } = toPage(
    rows.map((row) => ({ id: row.id, created_at: row.last_message_at, row })),
    ({ row }) => toChat(row, me),
  );
  return { items: items.filter((chat) => !chat.isHidden).sort(newestFirst), next };
}

const MOST_SEARCHED = 200;

/** By name. Who it is with is only known here, so it is looked for among the last 200. */
export async function findChats(me: Reader, text: string, signal: AbortSignal): Promise<Page<Chat>> {
  const rows = await run<ChatRow[]>(
    "chats found",
    selectChats()
      .order("last_message_at", { ascending: false })
      .limit(MOST_SEARCHED)
      .abortSignal(signal)
      .overrideTypes<ChatRow[], { merge: false }>(),
  );
  const wanted = text.trim().toLowerCase();
  const items = rows.map((row) => toChat(row, me)).filter((chat) => !chat.isHidden && chat.name.toLowerCase().includes(wanted));
  return { items: items.sort(newestFirst), next: null };
}

export async function fetchChat(id: string, me: Reader, signal: AbortSignal): Promise<Chat> {
  const row = await run<ChatRow>(
    "one chat",
    selectChats().eq("id", id).abortSignal(signal).single().overrideTypes<ChatRow, { merge: false }>(),
  );
  return toChat(row, me);
}

export type MessageRow = LinkedColumns<"linked_entity"> & {
  id: string;
  sender_id: string;
  text: string | null;
  created_at: string;
  is_deleted: boolean;
  media_type: MediaType | null;
  media_uri: string | null;
  media_size_bytes: number | string | null;
  media_width: number | null;
  media_height: number | null;
  media_duration_ms: number | null;
  sender: { full_name: string } | null;
};

const MESSAGE_COLUMNS = `id, sender_id, text, created_at, is_deleted, media_type, media_uri, media_size_bytes, media_width, media_height, media_duration_ms, ${linkedColumns("linked_entity")}, sender:profiles!sender_id(full_name)`;

export function toMessage(row: MessageRow): Message {
  const message = {
    id: row.id,
    senderId: row.sender_id,
    sender: row.sender?.full_name ?? GONE,
    createdAt: row.created_at,
    isDeleted: row.is_deleted,
  };
  // The database keeps what a deleted one said for some days. It isn't shown.
  if (row.is_deleted) return { ...message, text: "", linked: null, media: null };
  return {
    ...message,
    text: row.text?.trim() ?? "",
    linked: toLinked(row, "linked_entity"),
    media:
      row.media_type && row.media_uri
        ? {
            id: row.id,
            type: row.media_type,
            url: row.media_uri,
            sizeBytes: Number(row.media_size_bytes ?? 0),
            width: row.media_width,
            height: row.media_height,
            durationMs: row.media_duration_ms,
          }
        : null,
  };
}

/** The newest first, and older ones as someone scrolls up. */
export async function fetchMessages(chatId: string, cursor: Cursor | null, signal: AbortSignal): Promise<Page<Message>> {
  let query = supabase
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", chatId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<MessageRow[]>("messages", query.abortSignal(signal).overrideTypes<MessageRow[], { merge: false }>());
  return toPage(rows, toMessage);
}

const MOST_SHARED = 12;

/** The photos and videos sent in it, the last first. */
export async function fetchShared(chatId: string, signal: AbortSignal): Promise<Media[]> {
  const rows = await run<MessageRow[]>(
    "shared photos",
    supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", chatId)
      .eq("is_deleted", false)
      .not("media_uri", "is", null)
      .order("created_at", { ascending: false })
      .limit(MOST_SHARED)
      .abortSignal(signal)
      .overrideTypes<MessageRow[], { merge: false }>(),
  );
  return rows.flatMap((row) => toMessage(row).media ?? []);
}

export interface Person {
  id: string;
  name: string;
  profession: string;
  color: string | null;
  imageUrl: string | null;
  isVerified: boolean;
}

export async function findPeople(userId: string, text: string, signal: AbortSignal): Promise<Person[]> {
  const pattern = searchPattern(text);
  if (!pattern) return [];
  interface Row {
    id: string;
    full_name: string;
    profession: string | null;
    avatar_color: string | null;
    avatar_url: string | null;
    kyc_status: string;
  }
  const rows = await run<Row[]>(
    "people to write to",
    supabase
      .from("profiles")
      .select("id, full_name, profession, avatar_color, avatar_url, kyc_status")
      .ilike("full_name", pattern)
      // The accounts that ERP systems use aren't people.
      .eq("is_connector", false)
      .neq("full_name", DELETED_NAME)
      .neq("id", userId)
      .order("full_name")
      .limit(20)
      .abortSignal(signal),
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.full_name,
    profession: professionName(row.profession),
    color: row.avatar_color,
    imageUrl: row.avatar_url,
    isVerified: row.kyc_status === "verified",
  }));
}

export interface Team {
  id: string;
  name: string;
  kind: "facility" | "organization";
}

/** The facilities and organizations this person belongs to. */
export async function fetchTeams(me: Reader, signal: AbortSignal): Promise<Team[]> {
  const rows = await run<{ organization: { id: string; name: string } | null }[]>(
    "my organizations",
    supabase
      .from("organization_memberships")
      .select("organization:organizations!organization_id(id, name)")
      .eq("user_id", me.id)
      .abortSignal(signal)
      .overrideTypes<{ organization: { id: string; name: string } | null }[], { merge: false }>(),
  );
  return [
    ...me.facilities.map(({ id, name }): Team => ({ id, name, kind: "facility" })),
    ...rows.flatMap(({ organization }): Team[] => (organization ? [{ ...organization, kind: "organization" }] : [])),
  ];
}

export const chatKeys = {
  all: ["chats"] as const,
  lists: (userId: string) => [...chatKeys.all, "list", userId] as const,
  list: (userId: string, text: string) => [...chatKeys.lists(userId), text] as const,
  one: (id: string) => [...chatKeys.all, "one", id] as const,
  messages: (id: string) => [...chatKeys.all, "messages", id] as const,
  /** Under the messages, so that a new one asks for them again. */
  shared: (id: string) => [...chatKeys.messages(id), "shared"] as const,
  people: (userId: string, text: string) => [...chatKeys.all, "people", userId, text] as const,
  teams: (userId: string) => [...chatKeys.all, "teams", userId] as const,
};

/** Something was said in it, or about it. */
export const refreshChat = (client: QueryClient, id: string, userId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: chatKeys.messages(id) }),
    client.invalidateQueries({ queryKey: chatKeys.one(id) }),
    client.invalidateQueries({ queryKey: chatKeys.lists(userId) }),
  ]);

// --- Changing --------------------------------------------------------------------------

export interface Content {
  text: string;
  linked: Linked | null;
  media: Media | null;
}

export async function sendMessage(id: string, chatId: string, userId: string, { text, linked, media }: Content): Promise<void> {
  await addRow("messages", "send message", {
    id,
    conversation_id: chatId,
    sender_id: userId,
    text: text.trim() || null,
    status: "sent",
    ...fromLinked("linked_entity", linked),
    media_type: media?.type ?? null,
    media_uri: media?.url ?? null,
    media_size_bytes: media?.sizeBytes ?? null,
    media_width: media?.width ?? null,
    media_height: media?.height ?? null,
    media_duration_ms: media?.durationMs ?? null,
  });
}

const setMyRow = (label: string, chatId: string, userId: string, values: Record<string, unknown>) =>
  // A member of a facility has no row until they open its conversation.
  run(label, supabase.from("conversation_participants").upsert({ conversation_id: chatId, user_id: userId, ...values }));

/**
 * Read up to this message. Its own time counts, not the time on this device: with a clock that
 * runs ahead, the next messages would pass for read.
 */
export async function markChatRead(chatId: string, userId: string, upTo: string): Promise<void> {
  await setMyRow("mark chat read", chatId, userId, { unread_count: 0, last_read_at: upTo, deleted_at: null });
  await run(
    "mark chat notice read",
    supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("category", "chat_new_message")
      .eq("read", false)
      .eq("link_params->>id", chatId),
  );
}

/** Only from this person's own list. It comes back when someone writes in it again. */
export async function deleteChat({ id, at }: Pick<Chat, "id" | "at">, userId: string): Promise<void> {
  await setMyRow("delete chat", id, userId, { unread_count: 0, last_read_at: at, deleted_at: at });
}

/** For everyone in the conversation. The database allows it for one's own. */
export async function deleteMessage(id: string): Promise<void> {
  await changeRow("messages", "delete message", id, { is_deleted: true, deleted_at: new Date().toISOString() });
}

interface Target {
  personId?: string;
  facilityId?: string;
  organizationId?: string;
}

/** The conversation with them, a new one if there was none. */
export async function openChat({ personId, facilityId, organizationId }: Target, about: Linked | null = null): Promise<string> {
  return run<string>(
    "open chat",
    // Every parameter is named: the database once had two versions of this, and couldn't tell which was meant.
    supabase.rpc("start_conversation", {
      other_user_id: personId ?? null,
      target_facility_id: facilityId ?? null,
      target_organization_id: organizationId ?? null,
      ctx_type: about?.type ?? null,
      ctx_id: about?.id ?? null,
      ctx_code: about?.code ?? null,
      ctx_title: about?.title ?? null,
      ctx_subtitle: about?.subtitle || null,
      ctx_status: about?.status ?? null,
    }),
  );
}

interface TeamChatRow {
  id: string;
  people: { user_id: string; person: { memberships: { team_id: string }[] } | null }[];
}

/**
 * The conversation of one's own facility or organization. The database's own function can't be
 * asked for it: that gives any conversation with the facility this person has opened, which
 * may be the one with a customer.
 */
export async function openTeamChat({ id: teamId, kind }: Team, userId: string): Promise<string> {
  const column = `${kind}_id`;
  const rows = await run<TeamChatRow[]>(
    "team chats",
    supabase
      .from("conversations")
      .select(
        `id, people:conversation_participants(user_id, person:profiles!user_id(memberships:${kind}_memberships(team_id:${column})))`,
      )
      .eq(column, teamId)
      .order("created_at")
      .overrideTypes<TeamChatRow[], { merge: false }>(),
  );
  const ours = rows.find(({ people }) =>
    people.every((one) => one.user_id === userId || one.person?.memberships.some(({ team_id }) => team_id === teamId)),
  );
  if (ours) return ours.id;
  const id = newId();
  await addRow("conversations", "new team chat", { id, [column]: teamId });
  await setMyRow("join team chat", id, userId, {});
  return id;
}
