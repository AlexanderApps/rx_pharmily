import { movedHref, noticeHref } from "./links";

const { existsSync, readFileSync } = jest.requireActual<{
  existsSync: (path: string) => boolean;
  readFileSync: (path: string, as: "utf8") => string;
}>("fs");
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

// Every page of the previous app.
const PREVIOUS = `
/ /accept-terms /account /account-restricted /admin /admin/ads-moderation /admin/app-settings /admin/content-moderation
/admin/erp-connectors /admin/facility-org-requests /admin/faq-management /admin/formulary-merge /admin/formulary-requests
/admin/moderation /admin/moderation-detail /admin/ownership-transfer-requests /admin/payments /admin/permission-overrides
/admin/posts-moderation /admin/products /admin/profile-update-requests /admin/reference-data /admin/reports
/admin/role-management /admin/role-permissions /admin/rxlink-requests /ads /ads/ad-details /ads/ad-market-details
/ads/create-ad /ads/my-ads /bookmarks /chat /chat/thread /donations /donations/add-donation /donations/donation-details
/donations/donation-market-details /donations/list-donations /donations/my-donations /donations/my-responses
/donations/search-donations /formulary /help /help/ask-pharmacist /help/consult-details /help/consult-list /help/eula
/help/faq /help/information-terms /help/new-consult /help/new-question /help/privacy-policy /help/question-details
/help/report /help/user-guide /history /history/donation-history /history/job-history /history/rfq-history /jobs
/jobs/job-details /jobs/job-market-details /jobs/list-jobs /jobs/my-applications /jobs/my-jobs /jobs/post-job
/jobs/search-jobs /login /mediscope /mediscope/add-mediscope-request /mediscope/list-mediscope /mediscope/mediscope-details
/mediscope/mediscope-market-details /mediscope/my-mediscope /mediscope/my-responses /mediscope/search-mediscope
/notifications /notifications/settings /posts /posts/create-post /posts/post-details /profile /profile/cover-letters
/profile/create-facility /profile/create-organization /profile/facility-profile /profile/find-facility /profile/kyc-review
/profile/organization-profile /profile/price-templates /profile/user-profile /rfqs /rfqs/add-rfqs /rfqs/award-rfq
/rfqs/list-rfqs /rfqs/my-responses /rfqs/my-rfqs /rfqs/response-details /rfqs/response-rfqs /rfqs/rxrfq-details-screen
/rfqs/rxrfq-market-details /rfqs/search-rfqs /rxlink /rxlink/new-request /rxlink/request-details /services /settings
/settings/personal-info /settings/security /signup /update-required /utilities/price-checker /vitals /vitals/add-reading
`;

const hasPage = (pathname: string) =>
  ["(app)", "(app)/(tabs)", "(auth)", "."].some((group) =>
    [`${pathname}.tsx`, `${pathname}/index.tsx`].some((file) => existsSync(`src/app/${group}${file}`)),
  );

it("has a page for every page of the previous app", () => {
  const lost = PREVIOUS.trim()
    .split(/\s+/)
    .filter((pathname) => {
      const page = String(movedHref(pathname) ?? pathname).split("?")[0];
      return !hasPage(page === "/" ? "/index" : page);
    });
  expect(lost).toEqual([]);
});
