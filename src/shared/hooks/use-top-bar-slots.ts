import { create } from "zustand";
import type { Href } from "expo-router";

// The places in WebTopBar that the page in front fills with its title and buttons.
interface TopBarSlots {
  title: HTMLElement | null;
  actions: HTMLElement | null;
  setTitle: (node: unknown) => void;
  setActions: (node: unknown) => void;
  /** Page headers currently in the bar. At 0 the bar shows the section's name itself. */
  headers: number;
  addHeader: () => () => void;
}

export const useTopBarSlots = create<TopBarSlots>((set) => ({
  title: null,
  actions: null,
  // Used as View refs: on web a View's ref is its DOM element.
  setTitle: (node) => set({ title: node as HTMLElement | null }),
  setActions: (node) => set({ actions: node as HTMLElement | null }),
  headers: 0,
  addHeader: () => {
    set((state) => ({ headers: state.headers + 1 }));
    return () => set((state) => ({ headers: state.headers - 1 }));
  },
}));

// Each section's name as its landing page writes it. Inner pages show it before
// their title, as the way back.
const SECTIONS: Record<string, { label: string; href: Href }> = {
  "": { label: "Home", href: "/" },
  admin: { label: "Admin", href: "/admin" },
  ads: { label: "RxAds", href: "/ads" },
  bookmarks: { label: "My Bookmarks", href: "/bookmarks" },
  chat: { label: "Chats", href: "/chat" },
  donations: { label: "Donations", href: "/donations" },
  formulary: { label: "Formulary Requests", href: "/formulary" },
  help: { label: "RxHelp", href: "/help" },
  history: { label: "History", href: "/history" },
  jobs: { label: "RxJobs", href: "/jobs" },
  mediscope: { label: "MediScope", href: "/mediscope" },
  notifications: { label: "Notifications", href: "/notifications" },
  posts: { label: "Community", href: "/posts" },
  profile: { label: "Profiles", href: "/profile" },
  rfqs: { label: "RxRFQs", href: "/rfqs" },
  rxlink: { label: "RxLink", href: "/rxlink" },
  settings: { label: "Settings", href: "/settings" },
  vitals: { label: "RxVitals", href: "/vitals" },
};

// Opened from anywhere, often by people who don't use the section's landing page.
const STANDALONE = new Set(["/ads/ad-market-details", "/profile/facility-profile", "/profile/organization-profile"]);

/** The section a page belongs to, if any. */
export function topBarSection(pathname: string) {
  return STANDALONE.has(pathname) ? undefined : SECTIONS[pathname.split("/")[1] ?? ""];
}
