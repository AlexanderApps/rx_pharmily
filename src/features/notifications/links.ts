import type { Href } from "expo-router";

interface OldLink {
  pathname: string | null | undefined;
  params?: Record<string, unknown> | null;
}

// The 22 addresses notifications carry. The server keeps sending them, because phones with
// the previous app open them too. Each one goes to its page here.
const PAGES: Record<string, string> = {
  "/rfqs/rxrfq-market-details": "/rfqs/record",
  "/rfqs/rxrfq-details-screen": "/rfqs/record",
  "/rfqs/response-details": "/rfqs/quote",
  "/donations/donation-market-details": "/donations/record",
  "/donations/donation-details": "/donations/record",
  "/mediscope/mediscope-market-details": "/mediscope/record",
  "/mediscope/mediscope-details": "/mediscope/record",
  "/jobs/job-market-details": "/jobs/record",
  "/jobs/job-details": "/jobs/record",
  "/ads/ad-details": "/ads/record",
  "/chat/thread": "/chat/record",
  "/posts/post-details": "/community/record",
  "/help/consult-details": "/help/record?type=advice",
  "/help/question-details": "/help/record?type=question",
  "/rxlink/request-details": "/rxlink/record",
  "/admin/rxlink-requests": "/admin/rxlink/record",
  "/admin/reports": "/admin/help/record?type=report",
  // Only sent about something they suggested.
  "/formulary": "/formulary?view=mine",
  "/profile": "/profile",
  "/profile/user-profile": "/profile",
  "/profile/facility-profile": "/facilities/record",
  "/profile/organization-profile": "/organizations/record",
};

// Other addresses of the previous web app that people may have saved.
const MOVED: Record<string, string> = {
  "/login": "/sign-in",
  "/signup": "/sign-up",
  "/services": "/apps",
  "/posts": "/community",
  "/accept-terms": "/",
  "/account-restricted": "/",
  "/update-required": "/",
  "/rfqs/list-rfqs": "/rfqs",
  "/rfqs/search-rfqs": "/rfqs",
  "/rfqs/my-rfqs": "/rfqs?view=mine",
  "/rfqs/my-responses": "/rfqs?view=quotes",
  "/rfqs/add-rfqs": "/rfqs/new",
  "/rfqs/response-rfqs": "/rfqs/compare",
  "/rfqs/award-rfq": "/rfqs/compare",
  "/mediscope/list-mediscope": "/mediscope",
  "/mediscope/search-mediscope": "/mediscope",
  "/mediscope/my-mediscope": "/mediscope?view=mine",
  "/mediscope/my-responses": "/mediscope?view=answers",
  "/mediscope/add-mediscope-request": "/mediscope/new",
  "/donations/list-donations": "/donations",
  "/donations/search-donations": "/donations",
  "/donations/my-donations": "/donations?view=mine",
  "/donations/my-responses": "/donations?view=claims",
  "/donations/add-donation": "/donations/new",
  "/jobs/list-jobs": "/jobs",
  "/jobs/search-jobs": "/jobs",
  "/jobs/my-jobs": "/jobs?view=mine",
  "/jobs/my-applications": "/jobs?view=applied",
  "/jobs/post-job": "/jobs/new",
  "/ads/my-ads": "/ads?view=mine",
  "/ads/create-ad": "/ads/new",
  "/posts/create-post": "/community/new",
  "/notifications/settings": "/settings/notifications",
  "/profile/find-facility": "/facilities/join",
  "/profile/create-facility": "/facilities/new",
  "/profile/create-organization": "/facilities/new?kind=organization",
  "/profile/price-templates": "/price-lists",
  "/profile/cover-letters": "/cover-letters",
  "/settings/personal-info": "/profile",
  "/help/information-terms": "/help",
  "/help/eula": "/terms",
  "/help/faq": "/help",
  "/help/user-guide": "/help",
  "/help/ask-pharmacist": "/help/asked",
  "/help/consult-list": "/help/asked",
  "/help/new-question": "/help/ask?type=question",
  "/help/new-consult": "/help/ask?type=advice",
  "/help/report": "/help/ask?type=report",
  "/vitals/add-reading": "/vitals/add",
  "/rxlink/new-request": "/rxlink/new",
  "/help/privacy-policy": "/privacy",
  "/utilities/price-checker": "/price-checker",
  "/ads/ad-market-details": "/ads/record",
  "/history/rfq-history": "/history",
  "/history/donation-history": "/history",
  "/history/job-history": "/history",
  "/profile/kyc-review": "/admin/kyc",
  "/admin/facility-org-requests": "/admin/facilities",
  "/admin/profile-update-requests": "/admin/facilities",
  "/admin/ownership-transfer-requests": "/admin/facilities",
  "/admin/ads-moderation": "/admin/ads",
  "/admin/formulary-requests": "/admin/formulary",
  "/admin/formulary-merge": "/admin/formulary/record",
  "/admin/products": "/admin/medicines",
  "/admin/erp-connectors": "/admin/erp",
  "/admin/moderation": "/admin/people",
  "/admin/moderation-detail": "/admin/people",
  "/admin/permission-overrides": "/admin/people",
  "/admin/role-management": "/admin/people",
  "/admin/posts-moderation": "/admin/content",
  "/admin/content-moderation": "/admin/content",
  "/admin/faq-management": "/admin/answers",
  "/admin/reference-data": "/admin/lists",
  "/admin/role-permissions": "/admin/roles",
  "/admin/app-settings": "/admin/settings",
};

function withId(page: string, params: OldLink["params"]): Href {
  const id = params?.id;
  return (typeof id === "string" || typeof id === "number" ? `${page}${page.includes("?") ? "&" : "?"}id=${encodeURIComponent(id)}` : page) as Href;
}

/** The same address is for whoever asked and for the admin who answers. The server says which. */
const FOR_ADMINS: Record<string, string> = {
  "/help/question-details": "/admin/help/record?type=question",
  "/help/consult-details": "/admin/help/record?type=advice",
};

/** Where a notification goes. One without an address, or with an unknown one, opens the list. */
export function noticeHref({ pathname, params }: OldLink): Href {
  const page = pathname ? ((params?.for === "admin" && FOR_ADMINS[pathname]) || PAGES[pathname]) : undefined;
  return page ? withId(page, params) : ("/notifications" as Href);
}

/** The new page for an address of the previous app, or null when it isn't one. */
export function movedHref(pathname: string, params?: OldLink["params"]): Href | null {
  const page = PAGES[pathname] ?? MOVED[pathname];
  return page && page !== pathname ? withId(page, params) : null;
}
