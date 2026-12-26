import { toListItem } from "./api";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const row = {
  id: "1",
  code: "RFQ-0240",
  description: "Quarterly antibiotics restock",
  status: "published" as const,
  submission_deadline: "2027-01-04T17:00:00Z",
  created_at: "2026-12-26T10:00:00Z",
  facility: { name: "Ridgeview Pharmacy", location: "East Legon" },
  items: [{ count: 12 }],
};

it("reads a request for the list", () => {
  expect(toListItem(row)).toMatchObject({ title: "Quarterly antibiotics restock", itemCount: 12, facilityName: "Ridgeview Pharmacy" });
});

it("still shows a request whose facility can't be read", () => {
  expect(toListItem({ ...row, facility: null, items: [], description: "" })).toMatchObject({
    title: "RFQ-0240",
    itemCount: 0,
    facilityName: "Facility not available",
  });
});
