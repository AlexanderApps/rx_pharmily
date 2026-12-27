import { queryClient } from "@/lib/query-client";
import {
  inOrder,
  markFound,
  openFilter,
  outcomeOf,
  saveSearch,
  sendAnswer,
  setStatus,
  statusFilter,
  toAnswer,
  toListItem,
  toMyAnswer,
  toRecord,
  type Answer,
} from "./api";
import { newAnswer, toSend, whatIsMissing as missingAnswer, type AnswerDraft } from "./answer/answer-draft";
import { checksOf, newDraft, whatIsMissing } from "./draft";
import { searchHtml } from "./utils/mediscope-pdf";

type Row = Record<string, unknown>;
const mockCalls: [string, unknown?][] = [];
let mockFail: Record<string, string> = {};
let mockSearch: Row = {};
let mockUpdated: Row[] = [{ id: "s1" }];

jest.mock("@/lib/supabase", () => {
  const request = (name: string, data: unknown, values?: unknown) => {
    mockCalls.push([name, values]);
    const answer = mockFail[name] ? { data: null, error: { message: mockFail[name] } } : { data, error: null };
    const chain: Row = { then: (done: (value: unknown) => unknown) => Promise.resolve(answer).then(done) };
    for (const step of ["eq", "in", "is", "not", "select", "limit", "single", "overrideTypes"]) chain[step] = () => chain;
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => ({
        select: () => (table === "app_settings" ? request("settings", [{ value: 14 }]) : request(`read ${table}`, mockSearch)),
        insert: (row: Row) => request(`insert ${table}`, null, row),
        update: (values: Row) => request(`update ${table}`, mockUpdated, values),
        upsert: (rows: Row[]) => request(`upsert ${table}`, null, rows),
        delete: () => request(`delete ${table}`, null),
      }),
    },
  };
});

const names = () => mockCalls.map(([name]) => name).filter((name) => name !== "settings");
const now = Date.parse("2026-12-27T12:00:00Z");

const row = {
  id: "s1",
  code: "MS-2026-17",
  product: "Enoxaparin 40 mg",
  status: "published" as const,
  submission_deadline: null,
  created_at: "2026-12-20T12:00:00Z",
  is_removed: false,
  facility_id: "f1",
  facility: { name: "Aburi Pharmacy", location: "Aburi" },
};
const recordRow = {
  ...row,
  submission_deadline: "2999-01-01T00:00:00Z",
  created_by: "u1",
  published_at: null,
  is_custom_product: false,
  comment: " <b>10 syringes</b> ",
  image_url: null,
  visibility_scope: "All" as const,
  fulfilled_response_id: null,
  removed_reason: null,
  creator: { is_connector: false },
  rules: [],
};
const answerRow = {
  id: "a1",
  request_id: "s1",
  created_by: "u2",
  created_at: "2026-12-27T10:00:00Z",
  vendor_facility_id: "f2",
  availability: "full" as const,
  facility_where_available: "Harbour Chemists",
  cost: "68.00",
  currency: "GHS",
  comment: null,
  is_removed: false,
  vendor: { name: "Harbour Chemists", location: "Tema", kyc_status: "verified" },
};

// Otherwise its clean-up timer keeps the test running.
afterAll(() => queryClient.clear());

beforeEach(() => {
  mockCalls.length = 0;
  mockFail = {};
  mockSearch = recordRow;
  mockUpdated = [{ id: "s1" }];
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("a search in the list", () => {
  it("without a closing time closes some days after it was made", () => {
    expect(toListItem(row, 30, now)).toMatchObject({ status: "published", deadline: "2027-01-19T12:00:00.000Z" });
    expect(toListItem(row, 7, now).status).toBe("expired");
    expect(toListItem({ ...row, status: "fulfilled" }, 7, now).status).toBe("fulfilled");
  });

  it("says what came of it", () => {
    const one = toListItem({ ...row, answers: [{ count: 2 }] }, 30, now);
    expect(outcomeOf(one)).toBe("2 answers");
    expect(outcomeOf({ ...one, status: "expired" })).toBe("2 answers, none chosen");
    expect(outcomeOf({ ...one, answerCount: 0 })).toBe("No answers yet");
    expect(outcomeOf({ ...one, status: "fulfilled", foundAt: "Lakeside Pharmacy" })).toBe("Found at Lakeside Pharmacy");
  });

  it("is told apart as open or expired by the database", () => {
    const open = openFilter(7, now);
    expect(open).toBe(
      'submission_deadline.gt."2026-12-27T12:00:00.000Z",and(submission_deadline.is.null,created_at.gt."2026-12-20T12:00:00.000Z")',
    );
    expect(statusFilter(["draft", "published"], 7, now)).toBe(`status.eq.draft,and(status.eq.published,or(${open}))`);
    expect(statusFilter(["expired"], 7, now)).toContain("created_at.lte.");
  });
});

describe("answers", () => {
  it("say where it is: what they typed, or else where the facility is", () => {
    expect(toAnswer(answerRow)).toMatchObject({ place: "Tema", price: 68, isVerified: true });
    expect(toAnswer({ ...answerRow, facility_where_available: "Branch 2" }).place).toBe("Branch 2");
    expect(toAnswer({ ...answerRow, vendor: null })).toMatchObject({ facilityName: "Facility not available", isVerified: false });
  });

  it("know whether they were chosen, and survive a search that isn't shown any more", () => {
    const request = { code: "MS-1", product: "X", fulfilled_response_id: "a1", facility: null };
    expect(toMyAnswer({ ...answerRow, request }).search).toMatchObject({ isChosen: true });
    expect(toMyAnswer({ ...answerRow, request: null }).search).toBeNull();
  });

  it("are put cheapest first within one currency", () => {
    const one = (id: string, price: number, currency = "GHS"): Answer => ({ ...toAnswer(answerRow), id, price, currency });
    const all = [one("a", 90), one("b", 5, "USD"), one("c", 60)];
    expect(inOrder(all, "cheapest").map((answer) => answer.id)).toEqual(["c", "a", "b"]);
    expect(inOrder(all, "newest")).toBe(all);
  });
});

describe("an answer being written", () => {
  const facilities = [{ id: "f2", name: "Harbour Chemists" }];
  const answer = { ...newAnswer(facilities), availability: "full" as const, price: "1,092.5" };

  it("is ready with a price, and says how much when it isn't all of it", () => {
    expect(toSend(answer, facilities)).toMatchObject({ price: 1092.5, place: "Harbour Chemists", facilityId: "f2" });
    expect(missingAnswer({ ...answer, price: "0" })).toHaveProperty("price");
    expect(missingAnswer({ ...answer, price: "ninety" })).toHaveProperty("price");
    expect(missingAnswer({ ...answer, availability: "partial" })).toHaveProperty("note");
    expect(toSend(newAnswer([]), [])).toBeNull();
  });
});

describe("sendAnswer", () => {
  const ready: AnswerDraft = { id: "a1", facilityId: "f2", place: "Harbour Chemists", availability: "full", price: 68, currency: "GHS", note: "" };

  it("looks first whether it is still open", async () => {
    mockSearch = { ...recordRow, status: "closed" };
    await expect(sendAnswer(ready, "s1", "me", true)).rejects.toMatchObject({ kind: "not-found" });
    expect(names()).toEqual(["read mediscope_requests"]);
  });

  it("changes the same answer when it did arrive the first time", async () => {
    mockFail = { "insert mediscope_responses": 'duplicate key value violates unique constraint "mediscope_responses_pkey"' };
    await sendAnswer(ready, "s1", "me", true);
    expect(names()).toEqual(["read mediscope_requests", "insert mediscope_responses", "update mediscope_responses"]);
  });
});

describe("saving a search", () => {
  const draft = { ...newDraft([{ id: "f1" }]), product: " Enoxaparin " };

  it("starts as a draft, so that nobody is told yet", async () => {
    await saveSearch(draft, "me", true);
    expect(names()).toEqual(["insert mediscope_requests", "delete mediscope_visibility_rules"]);
    expect(mockCalls[0][1]).toMatchObject({ status: "draft", product: "Enoxaparin", facility_id: "f1", created_by: "me" });
  });

  it("leaves the status of an open one alone, and stops when it was refused", async () => {
    await saveSearch(draft, "me", false);
    expect(mockCalls[0][1]).not.toHaveProperty("status");
    mockUpdated = [];
    await expect(saveSearch(draft, "me", false)).rejects.toMatchObject({ kind: "not-allowed" });
  });

  it("remembers who had it, and forgets that when it opens again", async () => {
    await markFound("s1", "a1");
    await setStatus({ id: "s1", publishedAt: "2026-12-20" }, "published");
    expect(mockCalls.map(([, values]) => values)).toEqual([
      { status: "fulfilled", fulfilled_response_id: "a1" },
      { status: "published", fulfilled_response_id: null },
    ]);
  });

  it("says what is still missing", () => {
    const today = new Date("2026-12-27T12:00:00");
    const start = newDraft([{ id: "f1" }, { id: "f2" }], today);
    expect(Object.keys(whatIsMissing(start, today))).toEqual(["product", "facility"]);
    expect(whatIsMissing({ ...start, scope: "Restricted" }, today)).toHaveProperty("rules");
    expect(checksOf({ ...draft, deadline: start.deadline }, today)).toEqual([
      { label: "Product and facility", state: "done" },
      { label: "Closes in 3 days", state: "done" },
    ]);
  });
});

it("prints with everything people typed made safe", () => {
  const search = toRecord(recordRow, 30);
  expect(searchHtml(search)).toContain("&lt;b&gt;10 syringes");
  expect(searchHtml(search)).not.toContain("Answers (");
  expect(searchHtml(search, [toAnswer(answerRow)])).toContain("GHS 68.00");
});
