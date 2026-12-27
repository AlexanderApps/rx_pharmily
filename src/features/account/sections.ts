// Sections outside the sidebar, by the first part of their address.
const TITLES: Record<string, string> = {
  "cover-letters": "Cover letters",
  "price-lists": "Price lists",
  facilities: "Facilities",
  organizations: "Organizations",
  history: "History",
  settings: "Settings",
  chat: "RxChat",
  // In the sidebar too, but not for everyone. A notification can still lead there.
  rfqs: "RxRFQs",
  mediscope: "MediScope",
  donations: "Donations",
  jobs: "RxJobs",
  ads: "RxAds",
  rxlink: "RxLink",
  formulary: "Formulary",
  help: "RxHelp",
  vitals: "RxVitals",
  community: "Community",
  bookmarks: "Bookmarks",
};

export function sectionTitle(pathname: string): string | undefined {
  return TITLES[pathname.split("/")[1]];
}
