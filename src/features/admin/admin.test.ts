import { QueryClient } from "@tanstack/react-query";
import { waitingFor } from "@/shared/utils/time-ago";
import { nextAfter, takeOut } from "./after";
import { toKycCase, toKycItem } from "./kyc/api";
import { documentTabs, guessProfession } from "./kyc/words";
import { adminPageAt } from "./pages";
import { inOrder, joinQueues, type Queue, type QueueName } from "./queues";
import { toChanges, toRequestItem } from "./requests/api";
import { changedWords, isWaiting, kindsOf, ownWord, requestKind } from "./requests/kinds";

it("adds up lists and keeps the oldest day of them", () => {
  const queues = [
    { count: 2, oldest: "2026-12-26T10:00:00Z" },
    { count: 0, oldest: null },
    { count: 1, oldest: "2026-12-24T10:00:00Z" },
  ];
  expect(joinQueues(queues)).toEqual({ count: 3, oldest: "2026-12-24T10:00:00Z" });
  expect(joinQueues([])).toEqual({ count: 0, oldest: null });
});

it("puts the longest waiting queue first and empty ones last", () => {
  const nobody: Queue = { count: 0, oldest: null };
  const queues = {
    kyc: { count: 1, oldest: "2026-12-26" },
    help: nobody,
    facilities: { count: 1, oldest: "2026-12-20" },
    rxlink: nobody,
    ads: { count: 1, oldest: "2026-12-25" },
    formulary: nobody,
    payments: nobody,
    erp: nobody,
  } satisfies Record<QueueName, Queue>;
  expect(inOrder(queues).map(([name]) => name).slice(0, 4)).toEqual(["facilities", "ads", "kyc", "help"]);
});

it.each([
  ["2026-12-27T11:59:50Z", "1 min"],
  ["2026-12-27T11:15:00Z", "45 min"],
  ["2026-12-27T06:00:00Z", "6 h"],
  ["2026-12-26T12:00:00Z", "1 day"],
  ["2026-12-15T12:00:00Z", "12 days"],
])("has waited since %s for %s", (since, words) => expect(waitingFor(since, new Date("2026-12-27T12:00:00Z"))).toBe(words));

it("knows the admin pages by their address", () => {
  expect(adminPageAt("/admin/rxlink", true)?.label).toBe("RxLink");
  expect(adminPageAt("/admin", true)?.label).toBe("Admin hub");
  expect(adminPageAt("/admin/nothing", true)).toBeUndefined();
  expect(adminPageAt("/admin/rxlink", false)?.label).toBe("RxLink");
  expect(adminPageAt("/admin/payments", false)).toBeUndefined();
  expect(adminPageAt("/admin/roles", false)).toBeUndefined();
});

describe("after a decision", () => {
  const is = (id: number) => (one: number) => one === id;
  it("opens the one under it, then the one over it, then none", () => {
    expect(nextAfter([1, 2, 3], is(2))).toBe(3);
    expect(nextAfter([1, 2, 3], is(3))).toBe(2);
    expect(nextAfter([1], is(1))).toBeUndefined();
    // Opened from a notification, and not in the list.
    expect(nextAfter([1, 2], is(9))).toBe(1);
  });

  it("takes it out of the list at once", () => {
    const client = new QueryClient();
    client.setQueryData(["list"], { pages: [{ items: [1, 2], next: null }], pageParams: [null] });
    takeOut(client, ["list"], is(1));
    takeOut(client, ["not loaded"], is(1));
    expect(client.getQueryData(["list"])).toEqual({ pages: [{ items: [2], next: null }], pageParams: [null] });
    expect(client.getQueryData(["not loaded"])).toBeUndefined();
  });
});

describe("KYC review", () => {
  const person = { id: "1", created_at: "2026-12-25", full_name: "Nana Asante", role: "Pharmacy Technician", avatar_color: "#123456", avatar_url: null };
  const place = { id: "2", created_at: "2026-12-26", name: "Hilltop Pharmacy", type: ["Retail Pharmacy", "Clinic"], logo_url: null };

  it("shows people and places in one list", () => {
    expect(toKycItem("user", person)).toMatchObject({ type: "user", name: "Nana Asante", note: "Pharmacy technician" });
    expect(toKycItem("facility", place)).toMatchObject({ type: "facility", name: "Hilltop Pharmacy", note: "Retail pharmacy, clinic" });
  });

  it("knows whose place it is and who decided", () => {
    const row = {
      ...place, region: "Eastern", phone: null, email: null, kyc_status: "rejected" as const, kyc_submitted_at: "a", kyc_reviewed_at: "b",
      kyc_reviewed_by: "x", kyc_rejection_reason: "Blurry", registration_number: "PC/1", address: null, admin_user_id: "y",
    };
    const names = new Map([["x", "Efua Owusu"], ["y", "Esi Mensah"]]);
    expect(toKycCase("facility", row, names)).toMatchObject({ ownerName: "Esi Mensah", decidedBy: "Efua Owusu", licenceNumber: "PC/1", phone: "", role: null });
  });

  it("numbers papers of the same kind", () => {
    const papers = [
      { id: "a", type: "Government ID" as const },
      { id: "b", type: "Pharmacist License" as const },
      { id: "c", type: "Government ID" as const },
    ];
    expect(documentTabs(papers).map(({ label }) => label)).toEqual(["Government ID 1", "Pharmacist licence", "Government ID 2"]);
  });

  it("only fills in a profession that follows from what someone said", () => {
    expect(guessProfession("Pharmacist", null)).toBe("Pharmacist");
    expect(guessProfession("Pharmacy Technician", null)).toBe("Technician");
    expect(guessProfession("Procurement Officer", null)).toBeNull();
    expect(guessProfession("Pharmacist", "MCA")).toBe("MCA");
  });
});

describe("requests about facilities", () => {
  const row = { id: "1", status: "pending", created_at: "2026-12-26", person: { full_name: "Kofi Owusu" } };
  const names = new Map([["p", "Lakeside Pharmacy"]]);

  it("says what each one is about", () => {
    const words = (kind: Parameters<typeof toRequestItem>[0], more: object) => {
      const { title, note } = toRequestItem(kind, { ...row, ...more }, names);
      return `${title}: ${note}`;
    };
    expect(words("new_facility", { name: "Hilltop Pharmacy", region: "Eastern" })).toBe("Hilltop Pharmacy: Eastern · from Kofi Owusu");
    expect(words("facility_member", { facility: { name: "Ridgeview Pharmacy" } })).toBe("Kofi Owusu: Wants to join Ridgeview Pharmacy");
    expect(words("organization_facility", { facility: { name: "Ridgeview" }, organization: { name: "Goldline" } })).toBe("Ridgeview: Wants to join Goldline");
    expect(words("owner", { entity_type: "facility", entity_id: "p" })).toBe("Lakeside Pharmacy: Kofi Owusu asks for it");
    expect(words("change", { entity_type: "user", entity_id: "u", changes: { phone: "+233" } })).toBe("Kofi Owusu: Phone");
    expect(words("change", { entity_type: "facility", entity_id: "gone", changes: {} })).toBe("Facility not here any more: Nothing changed");
  });

  it("names the changed fields, and counts them when there are many", () => {
    expect(changedWords("facility", { address: "x", registrationNumber: "y" })).toBe("Registration number and address");
    expect(changedWords("facility", { name: "a", type: "b", region: "c", phone: "d" })).toBe("Name, type and 2 more");
  });

  it("shows before and after in people's words", () => {
    expect(toChanges("user", { profession: "MCA", phone: null }, { profession: "Technician", phone: "+233" })).toEqual([
      { key: "profession", label: "Profession", before: "Pharmacy technician", after: "Medicine counter assistant" },
      { key: "phone", label: "Phone", before: "+233", after: "" },
    ]);
    expect(toChanges("facility", { type: "Clinic, Hospital" }, { type: "Retail Pharmacy" })[0]).toMatchObject({ before: "Retail pharmacy", after: "Clinic, hospital" });
  });

  it("still waits when the previous app approved a change and stopped there", () => {
    expect(isWaiting("change", "approved")).toBe(true);
    expect(isWaiting("facility_member", "approved")).toBe(false);
  });

  it("looks for a place by the word that is its own", () => {
    expect(ownWord("The Hilltop Pharmacy Ltd")).toBe("Hilltop");
    expect(ownWord("St. Mary's Clinic")).toBe("Mary");
    expect(ownWord("New Pharmacy")).toBeNull();
  });

  it("knows the kinds by name and by tab", () => {
    expect(requestKind("owner")).toBe("owner");
    expect(requestKind("other")).toBeUndefined();
    expect(kindsOf("new")).toEqual(["new_facility", "new_organization"]);
    expect(kindsOf(null)).toHaveLength(7);
  });
});
