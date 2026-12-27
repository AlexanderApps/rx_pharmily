import type { Href } from "expo-router";

interface OldLink {
  pathname: string | null | undefined;
  params?: Record<string, unknown> | null;
}

// The 21 addresses notifications carry. The server keeps sending them, because phones with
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
  "/admin/rxlink-requests": "/admin/rxlink",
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
};

function withId(page: string, params: OldLink["params"]): Href {
  const id = params?.id;
  return (typeof id === "string" || typeof id === "number" ? `${page}${page.includes("?") ? "&" : "?"}id=${encodeURIComponent(id)}` : page) as Href;
}

/** Where a notification goes. One without an address, or with an unknown one, opens the list. */
export function noticeHref({ pathname, params }: OldLink): Href {
  const page = pathname ? PAGES[pathname] : undefined;
  return page ? withId(page, params) : ("/notifications" as Href);
}

/** The new page for an address of the previous app, or null when it isn't one. */
export function movedHref(pathname: string, params?: OldLink["params"]): Href | null {
  const page = PAGES[pathname] ?? MOVED[pathname];
  return page && page !== pathname ? withId(page, params) : null;
}
