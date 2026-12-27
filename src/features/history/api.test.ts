import { queryClient } from "@/lib/query-client";
import { mergePages, type Page } from "@/lib/pages";
import { byMonth, fetchHistory, fromApplication, fromQuote, type HistoryEntry } from "./api";

let mockRows: Record<string, unknown[]> = {};
let mockFail = "";
const mockAsked: string[] = [];

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const filters: string[] = [];
      const chain: Record<string, unknown> = {
        then: (done: (value: unknown) => unknown) => {
          const isAwards = filters.some((one) => one.startsWith("in rxrfq_id"));
          mockAsked.push(`${isAwards ? "awards" : table} ${filters.join("; ")}`);
          const answer =
            isAwards && mockFail ? { data: null, error: { message: mockFail } } : { data: mockRows[isAwards ? "awards" : table] ?? [], error: null };
          return Promise.resolve(answer).then(done);
        },
      };
      for (const step of ["select", "eq", "in", "is", "gt", "lte", "or", "not", "order", "limit", "abortSignal", "overrideTypes"])
        chain[step] = (...given: unknown[]) => {
          filters.push(`${step} ${given.map(String).join(" ")}`);
          return chain;
        };
      return chain;
    },
  },
}));

const signal = new AbortController().signal;
const entry = (id: string, createdAt: string): HistoryEntry => ({
  id,
  app: "rfq",
  did: "",
  title: id,
  who: "",
  amount: "",
  status: { label: "", tone: "grey", icon: "lock-outline" },
  createdAt,
});
const page = (items: HistoryEntry[], hasNext = false): Page<HistoryEntry> => ({
  items,
  next: hasNext ? { createdAt: "", id: "" } : null,
});

beforeEach(() => {
  mockRows = {};
  mockFail = "";
  mockAsked.length = 0;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterAll(() => queryClient.clear());

const request = {
  id: "r1",
  code: "RFQ-1",
  description: "Wound dressings",
  status: "awarded",
  submission_deadline: "2026-12-14T00:00:00Z",
  created_at: "2026-12-12T08:00:00Z",
  is_removed: false,
  facility_id: "f1",
  facility: null,
  items: [{ count: 2 }],
  quotes: [{ count: 4 }],
};

describe("putting the lists together", () => {
  it("keeps the newest 30 and goes on after the last one", () => {
    const days = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => entry(`${prefix}${i}`, new Date(Date.UTC(2026, 11, 31) - i * 86_400_000).toISOString()));
    const merged = mergePages([page(days("a", 20)), page(days("b", 20))]);
    expect(merged.items).toHaveLength(30);
    expect(merged.items.slice(0, 4).map((one) => one.id)).toEqual(["b0", "a0", "b1", "a1"]);
    expect(merged.next).toEqual({ createdAt: merged.items[29].createdAt, id: "a14" });
  });

  it("ends when no list has more", () => {
    expect(mergePages([page([entry("a", "2026-12-01")]), page([])]).next).toBeNull();
    expect(mergePages([page([entry("a", "2026-12-01")], true)]).next).toEqual({ createdAt: "2026-12-01", id: "a" });
    expect(mergePages([])).toEqual({ items: [], next: null });
  });

  it("has a heading for each month", () => {
    const months = byMonth([entry("a", "2026-12-20T12:00:00"), entry("b", "2026-12-02T12:00:00"), entry("c", "2025-12-02T12:00:00")]);
    expect(months.map((month) => [month.label, month.entries.length])).toEqual([
      ["December 2026", 2],
      ["December 2025", 1],
    ]);
  });
});

describe("asking for them", () => {
  it("asks only for the chosen sections, and only for what this person did", async () => {
    await fetchHistory("me", ["rfq", "job"], "answered", null, signal);
    expect(mockAsked.map((one) => one.split(" ")[0]).sort()).toEqual(["job_applications", "rxrfq_responses"]);
    expect(mockAsked.join()).toContain("or created_by.eq.me");
    expect(mockAsked.join()).not.toContain("facility_id.in");
  });

  it("leaves drafts out", async () => {
    await fetchHistory("me", ["rfq"], "posted", null, signal);
    expect(mockAsked[0]).toContain("status.eq.awarded");
    expect(mockAsked[0]).not.toContain("status.eq.draft");
  });

  it("adds what an awarded request came to, and does without when that fails", async () => {
    mockRows = {
      rxrfqs: [request],
      awards: [
        { id: "q1", rxrfq_id: "r1", grand_total: "9000", currency: "GHS", request: { awarded_vendor_id: "q2" } },
        { id: "q2", rxrfq_id: "r1", grand_total: "6420", currency: "GHS", request: { awarded_vendor_id: "q2" } },
      ],
    };
    const { items } = await fetchHistory("me", ["rfq"], "posted", null, signal);
    expect(items).toMatchObject([{ title: "Wound dressings", who: "4 quotes", amount: "GHS 6,420.00", status: { label: "Awarded" } }]);
    mockFail = "broken";
    expect((await fetchHistory("me", ["rfq"], "posted", null, signal)).items[0].amount).toBe("");
  });
});

it("still shows what was sent when the other side isn't shown any more", () => {
  const quote = { id: "q", requestId: "r", request: null, total: 10, currency: "GHS", status: "submitted", isRemoved: false, createdAt: "" };
  expect(fromQuote(quote as never)).toMatchObject({ title: "A request that isn't shown any more", href: "/rfqs/quote?id=q" });
  const applied = { id: "a", jobId: "j", status: "rejected", appliedAt: "", isRemoved: true, job: null };
  expect(fromApplication(applied as never)).toMatchObject({ href: undefined, status: { label: "Removed" } });
});
