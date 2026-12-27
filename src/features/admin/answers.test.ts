import type { ShownAdStatus } from "@/features/ads/types/ads.types";
import { groupReports } from "./ads/api";
import { choicesFor, effectOf } from "./ads/choices";
import { splitDevice, toHelpItem } from "./help/api";
import { toPayment } from "./payments/api";
import { adminStatus, toLinkCase, toLinkItem } from "./rxlink/api";

describe("questions and reports", () => {
  it("takes the line that the app adds off a report", () => {
    expect(splitDevice("It closed.\nTwice.\n\nRxPharmily 2.0.0, Pixel 8, android 36")).toEqual({
      text: "It closed.\nTwice.",
      device: "RxPharmily 2.0.0, Pixel 8, android 36",
    });
    // Written by a person, not by the app.
    expect(splitDevice("I like it.\n\nRxPharmily is good").device).toBeNull();
    expect(splitDevice("One line")).toEqual({ text: "One line", device: null });
  });

  it("says who asked", () => {
    const row = {
      id: "1",
      category: "General" as const,
      medication_name: "Metformin",
      question: "Can I take it with a cold remedy?",
      status: "pending" as const,
      created_at: "2026-12-26T10:00:00Z",
      person: null,
    };
    expect(toHelpItem("question", row)).toMatchObject({ type: "question", title: "Metformin", person: "Someone" });
  });
});

describe("RxLink requests", () => {
  const person = { id: "u1", full_name: "Ama Boateng", region: "Eastern" };
  const base = {
    id: "r1",
    code: "RL-1",
    comment: "Metformin 850 mg",
    created_at: "2026-12-26T08:00:00Z",
    waits_since: "2026-12-26T10:00:00Z",
    requester_closed_at: null,
    admin_closed_at: null,
    person,
  };

  it("is closed for an admin as soon as one side closed it", () => {
    const open = { status: "responded" as const, requester_closed_at: null, admin_closed_at: null };
    expect(adminStatus(open)).toBe("responded");
    expect(adminStatus({ ...open, admin_closed_at: "2026-12-26" })).toBe("resolved");
    expect(adminStatus({ ...open, requester_closed_at: "2026-12-26" })).toBe("resolved");
    expect(adminStatus({ ...open, status: "rejected", requester_closed_at: "2026-12-26" })).toBe("rejected");
  });

  it("shows since when it waits, and that they wrote back", () => {
    const photos = [{ image_type: "medication" as const }];
    expect(toLinkItem({ ...base, status: "pending", photos }, "waiting")).toMatchObject({ note: "Ama Boateng · 1 photo", since: base.waits_since, kind: "medication" });
    expect(toLinkItem({ ...base, status: "responded", photos }, "waiting").note).toBe("Ama Boateng · wrote back");
    expect(toLinkItem({ ...base, status: "responded", photos: [] }, "answered")).toMatchObject({ note: "Ama Boateng", since: base.created_at });
  });

  it("puts what any admin wrote on one side, with their name", () => {
    const { messages, hasWrittenBack } = toLinkCase({
      ...base,
      status: "responded",
      rejection_reason: null,
      looker: null,
      photos: [],
      messages: [
        { id: "m2", sender_id: "u1", message: "Two months", created_at: "2026-12-26T10:00:00Z", sender: person },
        { id: "m1", sender_id: "a1", message: "How many?", created_at: "2026-12-26T09:00:00Z", sender: { full_name: "Efua Owusu" } },
      ],
    });
    expect(hasWrittenBack).toBe(true);
    expect(messages.map(({ text, isMine, name }) => [text, isMine, name])).toEqual([
      ["Metformin 850 mg", false, "Ama Boateng"],
      ["How many?", true, "Efua Owusu"],
      ["Two months", false, "Ama Boateng"],
    ]);
  });
});

describe("ads", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  const labels = (status: ShownAdStatus, reports = 0, endsAt: string | null = "2027-01-10T00:00:00Z") =>
    choicesFor({ status, endsAt }, reports, now).map(({ label }) => label);

  it("offers what fits where the ad stands", () => {
    expect(labels("pending", 0, null)).toEqual(["Reject", "Approve"]);
    expect(labels("unpaid", 0, null)).toEqual(["Reject"]);
    expect(labels("approved")).toEqual(["Suspend", "Ban"]);
    expect(labels("approved", 2)).toEqual(["Leave it as it is", "Suspend", "Ban"]);
    expect(labels("suspended")).toEqual(["Ban", "Show it again"]);
    expect(labels("rejected")).toEqual([]);
  });

  it("doesn't show one again when its days are over", () => {
    expect(labels("suspended", 0, "2026-12-01T00:00:00Z")).toEqual(["Ban"]);
    expect(labels("ended", 1, "2026-12-01T00:00:00Z")).toEqual(["Leave it as it is"]);
  });

  it("only offers approve for one that is paid", () => {
    expect(effectOf("pending", 30)).toBe("It goes live at once, for 30 days.");
    expect(effectOf("unpaid", 30)).toContain("isn’t paid yet");
    expect(effectOf("rejected", 30)).toBeNull();
  });

  it("counts people and not reports", () => {
    const ad = { id: "a", title: "Cough remedy", category: "medication" as const, status: "approved" as const, created_at: "2026-12-01", expires_at: "2999-01-01", advertiser: null, payment: null };
    const report = (reporter_id: string, created_at: string, of = ad) => ({ reporter_id, created_at, ad: of });
    const items = groupReports([report("u1", "2026-12-26"), report("u1", "2026-12-27"), report("u2", "2026-12-25"), report("u2", "2026-12-27", { ...ad, id: "b" })]);
    expect(items.map(({ id, reportCount, since }) => [id, reportCount, since])).toEqual([
      ["a", 2, "2026-12-25"],
      ["b", 1, "2026-12-27"],
    ]);
  });
});

it("reads a payment, also one without an ad", () => {
  const row = {
    id: "p1",
    reference: "RXA-0413",
    status: "paid" as const,
    amount_due: "500.00",
    amount_paid: "450.00",
    currency: "GHS",
    created_at: "2026-12-26",
    payer: { full_name: "Nana Owusu" },
    reviewer: null,
    ads: [{ title: "Vaccine fridges", plan_duration_days: 30 }],
  };
  expect(toPayment(row)).toMatchObject({ toPay: 500, paid: 450, what: "30 days, featured", by: null });
  expect(toPayment({ ...row, amount_paid: null, ads: [] })).toMatchObject({ paid: null, what: "Not known", ad: null });
});
