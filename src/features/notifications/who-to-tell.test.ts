import { adminsToTell, whoToTell, type ChatReaders } from "../../../supabase/functions/notify-dispatch/who-to-tell";

const chat = (more: Partial<ChatReaders>) =>
  whoToTell({
    senderId: "ama",
    sentAt: "2026-12-27T09:00:00Z",
    readerIds: ["ama", "kofi", "efua", "kofi"],
    lastRead: [],
    waiting: [],
    offIds: [],
    ...more,
  });

it("tells everyone else once, also who never opened the chat", () => {
  expect(chat({})).toEqual(["kofi", "efua"]);
});

it("leaves out who has it open, and who switched it off", () => {
  expect(chat({ lastRead: [{ user_id: "kofi", last_read_at: "2026-12-27T09:00:00Z" }] })).toEqual(["efua"]);
  expect(chat({ offIds: ["efua"] })).toEqual(["kofi"]);
});

it("rings once for several messages, until the chat is read", () => {
  const waiting = [{ user_id: "kofi", created_at: "2026-12-27T08:50:00Z" }];
  expect(chat({ waiting })).toEqual(["efua"]);
  expect(chat({ waiting, lastRead: [{ user_id: "kofi", last_read_at: "2026-12-27T08:55:00Z" }] })).toEqual(["kofi", "efua"]);
});

it("tells every admin once, but not who did it or switched it off", () => {
  expect(adminsToTell(["a", "b", "b", "c", "d"], "c", ["d"])).toEqual(["a", "b"]);
});
