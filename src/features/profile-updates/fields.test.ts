import { phoneText } from "@/shared/utils/phone-number";
import { changesOf, CHECKED_FIELDS, needsDocument, problemsOf, toPlaceRow } from "./fields";

const now = { fullName: "Ama Boateng", title: "Mrs.", phone: "+233240000000" };
const problems = (changes: Record<string, string>, documents = 0) => problemsOf(CHECKED_FIELDS.user, changes, documents);

test("spaces and untouched fields are not a change", () => {
  expect(changesOf(now, { fullName: "Ama Boateng ", title: "Dr. (PharmD)" })).toEqual({ title: "Dr. (PharmD)" });
  expect(changesOf(now, { licenseNumber: "" })).toEqual({});
});

test("only a phone number goes without a document", () => {
  expect(needsDocument({ phone: "024" })).toBe(false);
  expect(problems({ phone: "024 412 3456" })).toEqual({});
  expect(problems({ phone: "024 412 3456", title: "Mr." })).toHaveProperty("document");
  expect(problems({ title: "Mr." }, 1)).toEqual({});
});

test("what can't be sent", () => {
  expect(problems({})).toHaveProperty("all");
  expect(problems({ fullName: "" }, 1)).toEqual({ fullName: "Full name can't be empty." });
  expect(problems({ phone: "030 222 1234" })).toHaveProperty("phone");
  expect(problemsOf(CHECKED_FIELDS.facility, { email: "hello" }, 1)).toHaveProperty("email");
});

test("a phone number as people here write it", () => {
  expect(phoneText("+233244123456")).toBe("024 412 3456");
  expect(phoneText("+447911123456")).toBe("+44 7911 123456");
  expect(phoneText("")).toBe("");
  expect(phoneText("not a number")).toBe("not a number");
});

test("a facility that isn't checked yet is saved by its columns", () => {
  expect(toPlaceRow("facility", { type: "Clinic, Retail Pharmacy", phone: "024 412 3456", address: "" })).toEqual({
    type: ["Clinic", "Retail Pharmacy"],
    phone: "+233244123456",
    address: null,
  });
  expect(toPlaceRow("organization", { type: "Other", location: "GA-1" })).toEqual({ type: "Other", headquarters_location: "GA-1" });
  expect(problemsOf(CHECKED_FIELDS.facility, { type: "", address: "x" })).toEqual({ type: "Type can't be empty." });
});
