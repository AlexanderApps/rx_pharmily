import { olderThan, PAGE_SIZE, toPage } from "./pages";

const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `id-${i}`, created_at: `2026-12-${String(28 - (i % 28)).padStart(2, "0")}` }));

describe("toPage", () => {
  it("shows one page and points at its last row when there is more", () => {
    const page = toPage(rows(PAGE_SIZE + 1), (row) => row.id);
    expect(page.items).toHaveLength(PAGE_SIZE);
    expect(page.next).toEqual({ id: `id-${PAGE_SIZE - 1}`, createdAt: rows(PAGE_SIZE).at(-1)!.created_at });
  });

  it("stops when exactly one page is left", () => {
    expect(toPage(rows(PAGE_SIZE), (row) => row.id).next).toBeNull();
  });

  it("handles an empty list", () => {
    expect(toPage([], () => null)).toEqual({ items: [], next: null });
  });
});

it("keeps rows with the same time apart by id", () => {
  expect(olderThan({ createdAt: "2026-12-26T10:00:00+00:00", id: "b" })).toBe(
    'created_at.lt."2026-12-26T10:00:00+00:00",and(created_at.eq."2026-12-26T10:00:00+00:00",id.lt."b")',
  );
});
