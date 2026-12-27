import type { Href } from "expo-router";
import type { NavGroup } from "@/shared/layout/nav";
import type { FoundGroup } from "@/shared/ui/search-results";

const ACCOUNT: FoundGroup["items"] = [
  { id: "profile", icon: "card-account-details-outline", title: "My profile", href: "/profile" as Href },
  { id: "verification", icon: "shield-check-outline", title: "Verification", href: "/verification" as Href },
  { id: "facilities", icon: "domain", title: "My facilities", href: "/facilities" as Href },
  { id: "history", icon: "history", title: "History", href: "/history" as Href },
  { id: "settings", icon: "cog-outline", title: "Settings", href: "/settings" as Href },
  { id: "notifications", icon: "bell-outline", title: "Notifications", href: "/notifications" as Href },
];

/** The pages this person can go to. Each section adds its own records here when it is built. */
export function findPages(nav: NavGroup[], text: string): FoundGroup[] {
  const wanted = text.trim().toLowerCase();
  const pages = nav.flatMap((group) =>
    group.items.map(({ label, icon, href }) => ({ id: String(href), icon, title: label, note: group.label, href })),
  );
  const items = [...pages, ...ACCOUNT].filter((item) => item.title.toLowerCase().includes(wanted));
  return items.length ? [{ label: "Go to", items }] : [];
}
