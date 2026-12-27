import { queryClient } from "@/lib/query-client";
import {
  moveApplication,
  saveJob,
  sendApplication,
  shownStatus,
  toApplication,
  toJob,
  toMyApplication,
  toMyJob,
  type Application,
} from "./api";
import { checksOf, draftOf, newDraft, requirementsOf, whatIsMissing, type Draft } from "./draft";

type Row = Record<string, unknown>;
const mockCalls: [string, unknown?][] = [];
let mockFail: Record<string, string> = {};
let mockJob: Row = {};
let mockUpdated: Row[] = [{ id: "x" }];

jest.mock("@/lib/supabase", () => {
  const request = (name: string, data: unknown, values?: unknown) => {
    mockCalls.push([name, values]);
    const answer = mockFail[name] ? { data: null, error: { message: mockFail[name] } } : { data, error: null };
    const chain: Row = { then: (done: (value: unknown) => unknown) => Promise.resolve(answer).then(done) };
    for (const step of ["eq", "in", "is", "select", "single", "overrideTypes"]) chain[step] = () => chain;
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => ({
        select: () => request(`read ${table}`, mockJob),
        insert: (row: Row) => request(`insert ${table}`, null, row),
        update: (values: Row) => request(`update ${table}`, mockUpdated, values),
      }),
    },
  };
});
const names = () => mockCalls.map(([name]) => name);
afterAll(() => queryClient.clear());

const row = {
  id: "j1",
  title: "Weekend locum pharmacist",
  job_type: "Locum Shift" as const,
  location: " East Legon ",
  salary_range: "GHS 350 a day",
  urgency: "Immediate",
  application_deadline: "2999-01-01T00:00:00Z",
  status: "open" as const,
  created_at: "2026-12-26T10:00:00Z",
  is_removed: false,
  company_name: null,
  facility: { name: "Ridgeview Pharmacy", kyc_status: "verified" },
  organization: null,
  posted_by: "u1",
  description: "Cover for two days",
  requirements: ["Registered", "Two years"],
  categories: ["Locum / Relief"],
  is_custom: false,
  facility_id: "f1",
  organization_id: null,
  removed_reason: null,
};

beforeEach(() => {
  mockCalls.length = 0;
  mockFail = {};
  mockJob = row;
  mockUpdated = [{ id: "x" }];
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("a job", () => {
  it("is read with whoever is hiring, registered or not", () => {
    expect(toJob(row)).toMatchObject({
      company: "Ridgeview Pharmacy",
      place: "East Legon",
      isVerified: true,
      isNeededNow: true,
      employer: { kind: "facility", id: "f1" },
    });
    const other = { ...row, facility: null, facility_id: null, is_custom: true, company_name: "Goldline" };
    expect(toJob(other)).toMatchObject({ company: "Goldline", isVerified: false, employer: { kind: "other", name: "Goldline" } });
    expect(toJob({ ...row, facility: null }).company).toBe("Employer not available");
  });

  it("is over once its last day has passed, and never without one", () => {
    const now = Date.parse("2026-12-27");
    expect(shownStatus("open", "2026-12-26", now)).toBe("expired");
    expect(shownStatus("open", "2026-12-28", now)).toBe("open");
    expect(shownStatus("open", null, now)).toBe("open");
    expect(shownStatus("closed", "2026-12-26", now)).toBe("closed");
  });

  it("counts who applied, who is new and who was hired", () => {
    const applications = [{ status: "submitted" as const }, { status: "hired" as const }, { status: "rejected" as const }];
    expect(toMyJob({ ...row, applications })).toMatchObject({ applicants: 3, fresh: 1, hired: 1 });
  });
});

describe("writing one", () => {
  const today = new Date("2026-12-27T12:00:00");
  const ready: Draft = {
    ...newDraft(today),
    title: "Locum",
    employer: { kind: "facility", id: "f1" },
    place: "Aburi",
    type: "Locum Shift",
    pay: "GHS 350",
    about: "Cover",
    requirements: "Registered",
  };

  it("takes requirements the way people paste them", () => {
    expect(requirementsOf("- Registered\n• Two years\n\n1. Alone\n2) Free on 2 January\n  24-hour cover ")).toEqual([
      "Registered",
      "Two years",
      "Alone",
      "Free on 2 January",
      "24-hour cover",
    ]);
  });

  it("says what is missing", () => {
    expect(whatIsMissing(ready, today)).toEqual({});
    expect(Object.keys(whatIsMissing(newDraft(today), today))).toEqual([
      "title",
      "employer",
      "place",
      "type",
      "pay",
      "about",
      "requirements",
    ]);
    expect(whatIsMissing({ ...ready, employer: { kind: "other", name: " " } }, today)).toHaveProperty("employer");
    expect(whatIsMissing({ ...ready, deadline: null }, today)).toEqual({});
    expect(checksOf(ready, today).every((check) => check.state === "done")).toBe(true);
  });

  it("is saved with either a registered employer or a name, never both", async () => {
    await saveJob(ready, "Aburi Pharmacy", "me", true);
    expect(mockCalls[0]).toEqual([
      "insert jobs",
      expect.objectContaining({ facility_id: "f1", organization_id: null, is_custom: false, company_name: null, company_logo: "AP", posted_by: "me" }),
    ]);
    await saveJob({ ...ready, employer: { kind: "other", name: "Goldline Wholesale" } }, "", "me", false);
    expect(mockCalls[1]).toEqual([
      "update jobs",
      expect.objectContaining({ facility_id: null, is_custom: true, company_name: "Goldline Wholesale", company_logo: "GW" }),
    ]);
    expect(mockCalls[1][1]).not.toHaveProperty("status");
  });

  it("opens again as it was written", () => {
    expect(draftOf(toJob(row))).toMatchObject({ requirements: "Registered\nTwo years", employer: { kind: "facility", id: "f1" } });
  });
});

describe("applying", () => {
  it("looks first whether the job is still open", async () => {
    mockJob = { ...row, status: "closed" };
    await expect(sendApplication("a1", "j1", "Hello", "me")).rejects.toMatchObject({ kind: "not-found" });
    expect(names()).toEqual(["read jobs"]);
  });

  it("counts as sent when it was there already", async () => {
    const twice = (name: string) => `duplicate key value violates unique constraint "job_applications_${name}"`;
    mockFail = { "insert job_applications": twice("job_id_applicant_id_key") };
    await expect(sendApplication("a1", "j1", "", "me")).resolves.toBeUndefined();
    mockFail = { "insert job_applications": twice("pkey") };
    await expect(sendApplication("a1", "j1", "", "me")).resolves.toBeUndefined();
    mockFail = { "insert job_applications": "broken" };
    await expect(sendApplication("a1", "j1", "", "me")).rejects.toMatchObject({ kind: "other" });
  });

  it("still reads when the job isn't shown any more", () => {
    const applied = { id: "a1", job_id: "j1", created_at: "2026-12-26", status: "rejected" as const, is_removed: null, job: null };
    expect(toMyApplication(applied)).toMatchObject({ job: null, status: "rejected" });
  });
});

describe("someone who applied", () => {
  const application: Application = toApplication({
    id: "a1",
    job_id: "j1",
    applicant_id: "u2",
    cover_note: null,
    applied_at: "2026-12-26",
    status: "submitted",
    is_removed: false,
    applicant: null,
  });

  it("moves on once, and not when that was done already", async () => {
    await moveApplication(application, "shortlisted");
    expect(mockCalls[0]).toEqual(["update job_applications", { status: "shortlisted" }]);
    mockUpdated = [];
    await expect(moveApplication(application, "hired")).rejects.toMatchObject({ kind: "not-allowed" });
  });

  it("shows without a profile", () => expect(application.name).toBe("Person not available"));
});
