import { toPriceList } from "./api";

const row = { id: "1", title: "January rates", source: "upload", uploaded_at: "2026-12-02T09:00:00Z", synced_at: null, items: [{ count: 86 }] };

it("tells an uploaded list from the one an ERP keeps", () => {
  expect(toPriceList(row)).toEqual({ id: "1", title: "January rates", isFromErp: false, count: 86, changedAt: row.uploaded_at });
  expect(toPriceList({ ...row, title: "ERPNext", source: "erpnext", synced_at: "2026-12-27T09:00:00Z", items: [] })).toMatchObject({
    title: "From your ERP",
    isFromErp: true,
    count: 0,
    changedAt: "2026-12-27T09:00:00Z",
  });
});
