import type { AvailableItem, MyDonation } from "@/features/donations/api";
import type { SearchListItem } from "@/features/mediscope/api";
import type { MyJob } from "@/features/rxjobs/api";
import type { RxRfqListItem } from "@/features/rxrfqs/api";
import { fromDonations } from "./market";
import { answersWaiting, applicantsWaiting, claimsWaiting, countsOf, quotesWaiting } from "./waiting";

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

const request = (code: string, quoteCount: number, deadline: string, more: Partial<RxRfqListItem> = {}): RxRfqListItem => ({
  id: code, code, title: `Title of ${code}`, status: "published", deadline, createdAt: inHours(-50), itemCount: 2,
  quoteCount, isRemoved: false, facilityId: "f", facilityName: "Aburi Pharmacy", facilityLocation: "Aburi", ...more,
});

describe("quotes", () => {
  it("leads with the one that closes first", () => {
    const waiting = quotesWaiting([request("RFQ-1", 2, inHours(200)), request("RFQ-2", 4, inHours(3)), request("RFQ-3", 0, inHours(1))]);
    expect(waiting).toMatchObject({ count: 6, label: "Quotes to compare", isSoon: true, href: "/rfqs/record?view=mine&id=RFQ-2" });
    expect(waiting?.line).toMatch(/^RFQ-2 closes to(day|morrow), 4 quotes in$/);
  });

  it("goes to the list when nothing hurries", () => {
    expect(quotesWaiting([request("RFQ-1", 2, inHours(200)), request("RFQ-2", 1, inHours(300))])).toMatchObject({
      note: "On 2 requests", isSoon: false, line: "3 quotes on 2 requests", href: "/rfqs?view=mine",
    });
    expect(quotesWaiting([request("RFQ-1", 1, inHours(200))])).toMatchObject({ label: "Quote to look at", line: "1 quote on RFQ-1" });
  });

  it("forgets what closed long ago, was removed or has no quotes", () => {
    const old = request("RFQ-1", 3, inHours(-24 * 40), { status: "expired" });
    expect(quotesWaiting([old, request("RFQ-2", 3, inHours(9), { isRemoved: true }), request("RFQ-3", 0, inHours(9))])).toBeNull();
    expect(quotesWaiting([request("RFQ-4", 3, inHours(-24), { status: "expired" })])).toMatchObject({ count: 3, isSoon: false });
  });
});

it("counts answers, claims and new applicants", () => {
  const search = { id: "s", product: "Enoxaparin 40 mg", answerCount: 2, deadline: inHours(40), isRemoved: false } as SearchListItem;
  const donation = { id: "d", code: "DON-1", items: [], waiting: 1, isRemoved: false } as unknown as MyDonation;
  const job = { id: "j", title: "Locum pharmacist", fresh: 3, isRemoved: false } as MyJob;
  const answers = answersWaiting([search]);
  expect(answers).toMatchObject({ count: 2, label: "MediScope answers", note: "Enoxaparin 40 mg" });
  expect(claimsWaiting([donation, { ...donation, id: "e" }])).toMatchObject({ count: 2, line: "2 claims waiting for your approval", href: "/donations?view=mine" });
  expect(applicantsWaiting([job])).toMatchObject({ count: 3, line: "3 new applicants for Locum pharmacist" });
  expect(applicantsWaiting([{ ...job, fresh: 0 }])).toBeNull();
  expect(countsOf(answers ? [answers] : [])).toEqual({ rfqs: undefined, mediscope: 2 });
});

it("shows a donation once, with what is left of it", () => {
  const item = (id: string, donationId: string, product: string): AvailableItem => ({
    id, donationId, product, quantity: 40, unit: "Box", expires: "2027-03-31", facilityId: donationId === "a" ? "mine" : "f",
    facilityName: "Volta Community Clinic", facilityLocation: "Ho", createdAt: "2026-12-26T10:00:00Z",
  });
  const entries = fromDonations([item("1", "a", "Amoxicillin"), item("2", "a", "ORS sachets"), item("3", "b", "Gloves")], { userId: "me", facilityIds: ["mine"] });
  expect(entries.map(({ title, note, isOwn }) => [title, note, isOwn])).toEqual([
    ["Amoxicillin and 1 more", "Expires from Mar 2027", true],
    ["Gloves, 40 boxes", "Expires Mar 2027", false],
  ]);
});
