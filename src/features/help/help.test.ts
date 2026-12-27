import { fullAdvice, fullQuestion, fullReport } from "./api";
import { fits, GUIDE } from "./guide";
import { EMERGENCY, QUESTION_ABOUT, REPORT_ABOUT, wordFor } from "./words";

const base = { id: "q", created_at: "2026-12-27T09:41:00Z" };

it("reads a question with its one answer, however the server gives it", () => {
  const answer = { id: "a", pharmacist_name: "Efua Owusu", message: "It depends.", created_at: "2026-12-27T11:20:00Z" };
  const row = { ...base, category: "Drug Interaction" as const, medication_name: " Metformin ", question: "Can I take\nboth?", status: "answered" as const };
  const asked = fullQuestion({ ...row, answers: answer });
  expect(asked).toMatchObject({ title: "Metformin", note: "Can I take both?", text: "Can I take\nboth?" });
  expect(asked.answers).toEqual([{ id: "a", name: "Efua Owusu", text: "It depends.", createdAt: answer.created_at, senderId: null }]);
  expect(fullQuestion({ ...row, answers: [answer] }).answers).toEqual(asked.answers);
  expect(fullQuestion({ ...row, medication_name: null, answers: null })).toMatchObject({ title: "Can I take", note: "Mixing medicines", answers: [] });
});

it("puts what was written back in order", () => {
  const asked = fullAdvice({
    ...base,
    code: "CON-1",
    category: "New Facility Setup",
    subject: "A second branch",
    description: "Which papers?",
    preferred_format: "in_person",
    status: "accepted",
    scheduled_at: null,
    answers: [
      { id: "2", consultant_name: "Yaw", message: "Two", created_at: "2026-12-28T10:00:00Z" },
      { id: "1", consultant_name: "Yaw", message: "One", created_at: "2026-12-27T10:00:00Z" },
    ],
  });
  expect(asked.answers.map(({ text }) => text)).toEqual(["One", "Two"]);
  expect(asked.facts.map(({ value }) => value)).toEqual(["Setting up a facility", "In person", "CON-1"]);
});

it("says who a report is about, when they said so", () => {
  const row = { ...base, type: "user" as const, subject: "Rude", description: "x", status: "submitted" as const };
  expect(fullReport({ ...row, reported_user: "Kofi" }).facts).toContainEqual({ label: "Who", value: "Kofi" });
  expect(fullReport({ ...row, reported_user: null }).facts).toHaveLength(1);
});

it("has words for everything, and shows what was added later as it is", () => {
  expect(wordFor(QUESTION_ABOUT, EMERGENCY)).toBe("Overdose or poisoning");
  expect(wordFor(REPORT_ABOUT, "bug")).toBe("A problem in the app");
  expect(wordFor(REPORT_ABOUT, "spam")).toBe("spam");
});

it("finds answers by all the words, in any order", () => {
  expect(fits(["How do I claim a donation?"], "donation CLAIM")).toBe(true);
  expect(fits(["How do I claim a donation?"], "donation job")).toBe(false);
  expect(fits(["Anything"], "  ")).toBe(true);
  expect(new Set(GUIDE.map((topic) => topic.id)).size).toBe(GUIDE.length);
});
