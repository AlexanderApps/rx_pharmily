import { movedHref, noticeHref } from "./links";

const { readFileSync } = jest.requireActual<{ readFileSync: (path: string, as: "utf8") => string }>("fs");
const handlers = readFileSync("supabase/functions/notify-dispatch/handlers.ts", "utf8");
const sent = [...new Set([...handlers.matchAll(/pathname: "([^"]+)"/g)].map((match) => match[1]))];

it("knows every address the server sends", () => {
  expect(sent).toHaveLength(22);
  const unknown = sent.filter((pathname) => noticeHref({ pathname }) === "/notifications");
  expect(unknown).toEqual([]);
});

it.each([
  ["/rfqs/rxrfq-details-screen", { id: "12" }, "/rfqs/record?id=12"],
  ["/profile/facility-profile", { id: "a b" }, "/facilities/record?id=a%20b"],
  ["/formulary", null, "/formulary?view=mine"],
  ["/help/question-details", { id: "7" }, "/help/record?type=question&id=7"],
  ["/help/question-details", { id: "7", for: "admin" }, "/admin/help/record?type=question&id=7"],
  ["/admin/reports", { id: "7" }, "/admin/help/record?type=report&id=7"],
  ["/somewhere/else", { id: "1" }, "/notifications"],
  [null, null, "/notifications"],
])("a notification for %s opens %s", (pathname, params, href) => {
  expect(noticeHref({ pathname, params })).toBe(href);
});

it("moves the previous app's addresses, and only those", () => {
  expect(movedHref("/jobs/job-details", { id: "3" })).toBe("/jobs/record?id=3");
  expect(movedHref("/login")).toBe("/sign-in");
  expect(movedHref("/profile")).toBeNull();
  expect(movedHref("/nothing")).toBeNull();
});
