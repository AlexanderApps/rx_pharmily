import { queryClient } from "@/lib/query-client";
import { fetchBookmarks, sectionHref, toBookmark } from "./api";

let mockRows: Record<string, unknown[]> = {};
const mockAsked: string[] = [];

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const filters: string[] = [];
      const chain: Record<string, unknown> = {
        then: (done: (value: unknown) => unknown) => {
          mockAsked.push(`${table} ${filters.join("; ")}`);
          return Promise.resolve({ data: mockRows[table] ?? [], error: null }).then(done);
        },
      };
      for (const step of ["select", "eq", "in", "is", "or", "order", "limit", "abortSignal", "overrideTypes"])
        chain[step] = (...given: unknown[]) => {
          filters.push(`${step} ${given.map(String).join(" ")}`);
          return chain;
        };
      return chain;
    },
  },
}));

const signal = new AbortController().signal;
const saved = (id: string, content_type: string, content_id: string) => ({
  id,
  content_type,
  content_id,
  code: "OLD",
  title: "As it was saved",
  subtitle: "Someone",
  created_at: "2026-12-20T00:00:00Z",
});
const job = {
  id: "j1",
  title: "Locum",
  job_type: "Locum Shift",
  location: "Accra",
  salary_range: "",
  urgency: "Standard",
  application_deadline: "2999-01-04T12:00:00Z",
  status: "open",
  created_at: "",
  is_removed: false,
  company_name: "Goldline",
  facility: null,
  organization: null,
};
const item = (id: string, quantity: number) => ({ id, product: `Item ${id}`, quantity, uom: "Box", batch: null, expiry_date: "2999-01-01", status: true, is_active: true, is_custom_product: false });
const donation = { id: "d1", code: "DON-1", status: "opened", created_at: "", is_removed: false, facility: { name: "Volta", location: "Ho" }, items: [item("i1", 40)] };

beforeEach(() => {
  mockRows = {};
  mockAsked.length = 0;
});
afterAll(() => queryClient.clear());

it("shows each one as it is now, in the order they were saved", async () => {
  mockRows = { bookmarks: [saved("b1", "donation", "d1"), saved("b2", "job", "j1"), saved("b3", "job", "j2")], jobs: [job], donations: [donation] };
  const { items } = await fetchBookmarks("me", "", null, null, signal);
  expect(items).toMatchObject([
    { id: "b1", code: "DON-1", title: "Item i1", who: "Volta, Ho", end: "40 boxes left", isGone: false },
    { id: "b2", title: "Locum", who: "Goldline, Accra", end: "Apply by 4 Jan 2999", isSoon: false },
    { id: "b3", title: "As it was saved", who: "Someone", isGone: true, tag: { label: "Not shown" } },
  ]);
  // One request for each section that is in it.
  expect(mockAsked.map((one) => one.split(" ")[0])).toEqual(["bookmarks", "donations", "jobs"]);
  expect(mockAsked[2]).toContain("in id j1,j2");
});

it("says what became of one that is over", async () => {
  mockRows = {
    bookmarks: [saved("b1", "job", "j1"), saved("b2", "donation", "d1")],
    jobs: [{ ...job, application_deadline: "2020-01-01" }],
    donations: [{ ...donation, items: [item("i1", 1), item("i2", 2)] }],
  };
  const { items } = await fetchBookmarks("me", "", null, null, signal);
  expect(items[0].tag?.label).toBe("Expired");
  expect(items[0].end).toBeUndefined();
  expect(items[1].end).toBe("2 things left");
});

it("searches and filters what was saved", async () => {
  await fetchBookmarks("me", "volta", "donation", null, signal);
  expect(mockAsked).toHaveLength(1);
  expect(mockAsked[0]).toContain("eq content_type donation");
  expect(mockAsked[0]).toContain('title.ilike."%volta%",subtitle.ilike."%volta%",code.ilike."%volta%"');
});

it("opens in its own section on a phone", () => {
  expect(sectionHref("rxrfq", "7")).toBe("/rfqs/record?id=7");
  expect(toBookmark(saved("b", "job", "j") as never, undefined).code).toBe("OLD");
});
