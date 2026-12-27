import { QueryClient } from "@tanstack/react-query";
import { sendMessage } from "./api";
import { clearOutbox, EMPTY, send, sendAgain, setDraft, useOutbox } from "./outbox";

jest.mock("./api", () => ({ sendMessage: jest.fn(), refreshChat: jest.fn(async () => {}) }));
const sending = jest.mocked(sendMessage);
const client = new QueryClient();

beforeEach(clearOutbox);

it("keeps one that failed, and sends the same one again", async () => {
  sending.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce();
  expect(await send(client, "me", "c1", { ...EMPTY, text: "Hello" })).toBe(false);
  const [failed] = useOutbox.getState().messages;
  expect(failed).toMatchObject({ text: "Hello", hasFailed: true });

  expect(await sendAgain(client, "me", failed)).toBe(true);
  expect(useOutbox.getState().messages).toEqual([]);
  expect(sending.mock.calls[1][0]).toBe(sending.mock.calls[0][0]);
});

it("keeps what is being written for each chat", () => {
  setDraft("c1", { text: "Half a" });
  setDraft("c2", { text: "Other" });
  setDraft("c1", { text: "Half a word" });
  expect(useOutbox.getState().drafts).toMatchObject({ c1: { text: "Half a word" }, c2: { text: "Other" } });
});
