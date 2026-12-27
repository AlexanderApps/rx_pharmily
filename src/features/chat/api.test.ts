import { toChat, toMessage, type ChatRow, type Message, type MessageRow } from "./api";
import { toRows } from "./thread-rows";

const NOTHING = { type: null, id: null, code: null, title: null, subtitle: null, status: null };
const prefixed = (prefix: string, values: object) =>
  Object.fromEntries(Object.entries({ ...NOTHING, ...values }).map(([key, value]) => [`${prefix}_${key}`, value]));

const person = (user_id: string, full_name: string, works: string[] = [], more: object = {}) => ({
  user_id,
  unread_count: 0,
  last_read_at: null,
  deleted_at: null,
  person: {
    full_name,
    profession: "Pharmacist",
    avatar_color: "#111111",
    avatar_url: null,
    memberships: works.map((facility_id) => ({ facility_id })),
  },
  ...more,
});

const said = (sender_id: string, more: object = {}) => ({
  sender_id,
  text: "Good morning",
  created_at: "2026-12-27T09:00:00Z",
  is_deleted: false,
  media_type: null,
  linked_entity_title: null,
  sender: { full_name: sender_id === "me" ? "Ama Boateng" : "Kofi Owusu" },
  ...more,
});

const row = (more: object): ChatRow =>
  ({
    id: "c1",
    facility_id: null,
    organization_id: null,
    created_at: "2026-12-01T09:00:00Z",
    last_message_at: "2026-12-01T09:00:00Z",
    facility: null,
    organization: null,
    people: [person("me", "Ama Boateng"), person("kofi", "Kofi Owusu")],
    last: [said("kofi")],
    ...prefixed("context", {}),
    ...more,
  }) as ChatRow;

const ME = { id: "me", facilities: [{ id: "aburi", name: "Aburi Pharmacy" }] };

it("names a chat after the other side", () => {
  expect(toChat(row({}), ME)).toMatchObject({ kind: "person", name: "Kofi Owusu", note: "Pharmacist" });

  const theirs = { facility_id: "ridge", facility: { name: "Ridgeview Pharmacy" }, people: [person("me", "Ama Boateng", ["aburi"])] };
  expect(toChat(row(theirs), ME)).toMatchObject({ kind: "group", name: "Ridgeview Pharmacy" });

  const ours = { facility_id: "aburi", facility: { name: "Aburi Pharmacy" } };
  const colleagues = [person("me", "Ama Boateng", ["aburi"]), person("efua", "Efua Mensah", ["aburi"])];
  expect(toChat(row({ ...ours, people: colleagues }), ME)).toMatchObject({ name: "Aburi Pharmacy", note: "Your team" });
  expect(toChat(row({ ...ours, people: [...colleagues, person("kofi", "Kofi Owusu", ["other"])] }), ME)).toMatchObject({
    name: "Kofi Owusu",
    note: "To everyone at Aburi Pharmacy",
  });
});

it("knows what is new, also before the database counts", () => {
  const read = (last_read_at: string | null, unread_count = 0) => [person("me", "Ama", [], { last_read_at, unread_count }), person("kofi", "Kofi Owusu")];
  expect(toChat(row({ people: read(null) }), ME).newCount).toBe(1);
  expect(toChat(row({ people: read("2026-12-27T08:00:00Z", 3) }), ME).newCount).toBe(3);
  expect(toChat(row({ people: read("2026-12-27T09:30:00Z", 3) }), ME).newCount).toBe(0);
  expect(toChat(row({ last: [said("me")] }), ME)).toMatchObject({ newCount: 0, last: { words: "You: Good morning" } });
});

it("leaves out the empty and the deleted, until someone writes again", () => {
  const gone = (deleted_at: string) => toChat(row({ people: [person("me", "Ama", [], { deleted_at }), person("kofi", "Kofi")] }), ME);
  expect(toChat(row({ last: [] }), ME).isHidden).toBe(true);
  expect(gone("2026-12-27T10:00:00Z").isHidden).toBe(true);
  expect(gone("2026-12-27T08:00:00Z").isHidden).toBe(false);
});

it("says what the last message was when it had no words", () => {
  const words = (more: object) => toChat(row({ last: [said("kofi", { text: null, ...more })] }), ME).last?.words;
  expect(words({ media_type: "video" })).toBe("Video");
  expect(words({ linked_entity_title: "Quarterly antibiotics" })).toBe("Quarterly antibiotics");
  expect(words({ is_deleted: true })).toBe("Message deleted");
});

it("never shows what a deleted message said", () => {
  const message = toMessage({
    id: "m",
    sender_id: "kofi",
    text: "Secret",
    created_at: "2026-12-27T09:00:00Z",
    is_deleted: true,
    media_type: "image",
    media_uri: "https://example.com/a.jpg",
    sender: null,
    ...prefixed("linked_entity", { type: "rfq", id: "1", title: "Secret" }),
  } as unknown as MessageRow);
  expect(message).toMatchObject({ isDeleted: true, text: "", linked: null, media: null });
});

const message = (id: string, senderId: string, createdAt: string): Message => ({
  id, senderId, createdAt, sender: senderId, text: id, linked: null, media: null, isDeleted: false,
});

it("groups what was sent close together, under its day", () => {
  const rows = toRows(
    [
      message("d", "kofi", "2026-12-27T09:33:00"),
      message("c", "me", "2026-12-27T09:22:00"),
      message("b", "me", "2026-12-27T09:20:00"),
      message("a", "kofi", "2026-12-26T09:12:00"),
    ],
    [],
    "me",
    new Date("2026-12-27T10:00:00"),
  );
  expect(rows.map(({ day }) => day)).toEqual([undefined, undefined, "Today", "Yesterday"]);
  expect(rows.map(({ isFirst, isLast }) => [isFirst, isLast])).toEqual([[true, true], [false, true], [true, false], [true, true]]);
});

it("shows a message on its way once, also when it has just arrived", () => {
  const waiting = (id: string, hasFailed = false) => ({
    id, chatId: "c1", createdAt: "2026-12-27T09:40:00", hasFailed, text: id, linked: null, media: null,
  });
  const rows = toRows([message("x", "me", "2026-12-27T09:39:00")], [waiting("x"), waiting("y", true), waiting("z")], "me");
  expect(rows.map((row) => row.id)).toEqual(["z", "y", "x"]);
  expect(rows[1]).toMatchObject({ isLast: true, outgoing: { hasFailed: true } });
});
