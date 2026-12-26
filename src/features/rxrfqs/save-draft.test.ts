import { saveDraft } from "./api";
import { newDraft, newItem, type Draft } from "./draft";

type Row = Record<string, unknown>;
const mockCalls: string[] = [];
let mockFail: Record<string, string> = {};
let mockUpdated: Row[] = [{ id: "r" }];

jest.mock("@/lib/supabase", () => {
  const request = (name: string, data: unknown) => {
    mockCalls.push(name);
    const answer = mockFail[name] ? { data: null, error: { message: mockFail[name] } } : { data, error: null };
    const chain: Record<string, unknown> = {
      then: (done: (value: unknown) => unknown) => Promise.resolve(answer).then(done),
    };
    for (const step of ["eq", "in", "select"]) chain[step] = () => chain;
    chain.not = (_: string, __: string, ids: string) => {
      mockCalls.push(`keep ${ids}`);
      return chain;
    };
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => ({
        insert: (row: Row) => request(`insert ${table} ${row.status}`, null),
        update: () => request(`update ${table}`, mockUpdated),
        upsert: (rows: Row[]) => request(`upsert ${table} ${rows.length}`, null),
        delete: () => request(`delete ${table}`, null),
      }),
    },
  };
});

const draft = (change: Partial<Draft> = {}): Draft => ({
  ...newDraft([{ id: "f1" }]),
  id: "r",
  items: [newItem({ value: "p1", label: "A", unit: "Box" }, "i1")],
  ...change,
});

beforeEach(() => {
  mockCalls.length = 0;
  mockFail = {};
  mockUpdated = [{ id: "r" }];
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("saveDraft", () => {
  it("is never published by saving, and adds rows before it removes any", async () => {
    await saveDraft(draft(), "me", true);
    expect(mockCalls).toEqual([
      "insert rxrfqs draft",
      "upsert rxrfq_items 1",
      "delete rxrfq_items",
      "keep (i1)",
      "delete rxrfq_visibility_rules",
    ]);
  });

  it("removes nothing when the new rows didn't arrive", async () => {
    mockFail = { "upsert rxrfq_items 1": "broken" };
    await expect(saveDraft(draft(), "me", false)).rejects.toThrow();
    expect(mockCalls).toEqual(["update rxrfqs", "upsert rxrfq_items 1"]);
  });

  it("goes on with a draft that did arrive the first time", async () => {
    mockFail = { "insert rxrfqs draft": 'duplicate key value violates unique constraint "rxrfqs_pkey"' };
    await saveDraft(draft({ items: [] }), "me", true);
    expect(mockCalls.slice(0, 2)).toEqual(["insert rxrfqs draft", "update rxrfqs"]);
  });

  it("stops when it was published in the meantime", async () => {
    mockUpdated = [];
    await expect(saveDraft(draft(), "me", false)).rejects.toMatchObject({ kind: "not-allowed" });
    expect(mockCalls).toEqual(["update rxrfqs"]);
  });

  it("keeps the limits only while it is limited", async () => {
    const rules = [{ id: "u1", type: "Region" as const, value: "Ashanti", facilityId: null }];
    await saveDraft(draft({ rules, scope: "Restricted" }), "me", false);
    expect(mockCalls).toContain("upsert rxrfq_visibility_rules 1");
    mockCalls.length = 0;
    await saveDraft(draft({ rules }), "me", false);
    expect(mockCalls).not.toContain("upsert rxrfq_visibility_rules 1");
  });
});
