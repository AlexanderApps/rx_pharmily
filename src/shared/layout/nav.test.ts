import { currentHref, navFor } from "./nav";

const labels = (options: Partial<Parameters<typeof navFor>[0]>) =>
  navFor({ hasFeature: () => true, hasCommunity: true, isAdmin: false, ...options }).map((group) =>
    [group.label, ...group.items.map((item) => item.label)].filter(Boolean).join(" "),
  );

it("shows a professional everything but the review queues", () => {
  expect(labels({})).toEqual([
    "Home Community Bookmarks",
    "Marketplace RxRFQs MediScope Donations RxJobs RxAds",
    "Tools RxLink Formulary Price Checker RxVitals RxHelp",
  ]);
});

it("leaves out what a person's role doesn't include, and a group with nothing in it", () => {
  const allowed = ["RxLink", "RxVital", "RxHelp"];
  expect(labels({ hasFeature: (feature) => allowed.includes(feature), hasCommunity: false })).toEqual([
    "Home",
    "Tools RxLink RxVitals RxHelp",
  ]);
});

it("gives admins the review queues with what is waiting", () => {
  const review = navFor({ hasFeature: () => true, hasCommunity: true, isAdmin: true, waits: { kyc: { count: 5, note: "5 to check" } } }).at(-1);
  expect(review?.label).toBe("Review");
  expect(review?.items.map((item) => item.count)).toEqual([5, undefined, undefined]);
  expect(review?.items[0].countNote).toBe("5 to check");
});

it.each([
  ["/", "/"],
  ["/rfqs", "/rfqs"],
  ["/rfqs/record", "/rfqs"],
  ["/admin/kyc", "/admin/kyc"],
  ["/admin/roles", "/admin"],
  ["/rfqs-old", undefined],
])("on %s lights up %s", (pathname, href) => {
  const groups = navFor({ hasFeature: () => true, hasCommunity: true, isAdmin: true });
  expect(currentHref(groups, pathname)).toBe(href);
});
