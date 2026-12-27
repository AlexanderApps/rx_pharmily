import type { Href } from "expo-router";
import type { IconName } from "@/shared/ui/icon";

export interface SettingsPlace {
  id: "profile" | "verification" | "letters" | "facilities" | "prices" | "notifications" | "appearance" | "security";
  icon: IconName;
  label: string;
  href: Href;
}

const place = (id: SettingsPlace["id"], icon: IconName, label: string, path: string): SettingsPlace => ({
  id,
  icon,
  label,
  href: path as Href,
});

export const SETTINGS: { label: string; places: SettingsPlace[] }[] = [
  {
    label: "You",
    places: [
      place("profile", "card-account-details-outline", "My profile", "/profile"),
      place("verification", "shield-check-outline", "Verification", "/verification"),
      place("letters", "file-account-outline", "Cover letters", "/cover-letters"),
    ],
  },
  {
    label: "Work",
    places: [
      place("facilities", "domain", "My facilities", "/facilities"),
      place("prices", "cash-multiple", "Price lists", "/price-lists"),
    ],
  },
  {
    label: "App",
    places: [
      place("notifications", "bell-outline", "Notifications", "/settings/notifications"),
      place("appearance", "theme-light-dark", "Appearance", "/settings/appearance"),
      place("security", "lock-outline", "Security", "/settings/security"),
    ],
  },
];
