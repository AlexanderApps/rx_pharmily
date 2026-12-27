import { afterName, olderThan, PAGE_SIZE, toNamePage, toPage } from "./pages";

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

it("goes on after a name, also one with quotes in it", () => {
  expect(afterName({ name: "Amoxicillin (500), caps", id: "b" })).toBe(
    'name.gt."Amoxicillin (500), caps",and(name.eq."Amoxicillin (500), caps",id.gt."b")',
  );
  expect(afterName({ name: 'A "B" \\ C', id: "b" })).toContain('name.gt."A \\"B\\" \\\\ C"');
  const named = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => ({ id: `${i}`, name: `Medicine ${i}` }));
  expect(toNamePage(named, (row) => row.id).next).toEqual({ id: "29", name: "Medicine 29" });
  expect(toNamePage(named.slice(1), (row) => row.id).next).toBeNull();
});
