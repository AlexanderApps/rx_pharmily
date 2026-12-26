import type { Href } from "expo-router";
import type { ComponentProps } from "react";
import type { Feature } from "@/shared/layout/nav";
import type { AppCard } from "@/shared/ui/app-grid";

export interface AppEntry extends Pick<ComponentProps<typeof AppCard>, "label" | "icon" | "tone"> {
  feature: Feature;
  href: Href;
}

export const MARKETPLACE_APPS: AppEntry[] = [
  { feature: "RxRFQ", label: "RxRFQs", icon: "file-document-outline", tone: "rfq", href: "/rfqs" as Href },
  { feature: "MediScope", label: "MediScope", icon: "heart-search", tone: "mediscope", href: "/mediscope" as Href },
  { feature: "Donations", label: "Donations", icon: "hand-heart-outline", tone: "donation", href: "/donations" as Href },
  { feature: "Jobs", label: "RxJobs", icon: "briefcase-outline", tone: "job", href: "/jobs" as Href },
  { feature: "Ads", label: "RxAds", icon: "bullhorn-outline", tone: "ad", href: "/ads" as Href },
  { feature: "RxChat", label: "RxChat", icon: "chat-outline", tone: "chat", href: "/chat" as Href },
];

export const TOOL_APPS: AppEntry[] = [
  { feature: "RxLink", label: "RxLink", icon: "pill", tone: "link", href: "/rxlink" as Href },
  { feature: "RxVital", label: "RxVitals", icon: "heart-pulse", tone: "red", href: "/vitals" as Href },
  { feature: "RxHelp", label: "RxHelp", icon: "lifebuoy", tone: "chat", href: "/help" as Href },
  { feature: "Formulary", label: "Formulary", icon: "clipboard-plus-outline", tone: "amber", href: "/formulary" as Href },
  { feature: "price_checker", label: "Price Checker", icon: "cash-check", tone: "link", href: "/price-checker" as Href },
];
