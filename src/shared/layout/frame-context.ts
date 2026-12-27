import type { Href } from "expo-router";
import { createContext, useContext } from "react";
import type { AppName } from "@/shared/ui/app-label";
import type { IconName } from "@/shared/ui/icon";
import type { SearchState } from "@/shared/ui/search-results";
import type { NavGroup } from "./nav";

export interface Notice {
  id: string;
  app?: AppName;
  icon?: IconName;
  title: string;
  /** "RFQ-0241 · 5 min" */
  note: string;
  isNew: boolean;
  href: Href;
  /** Marks it read. */
  onOpen?: () => void;
}

/** What stands around every page: who is signed in, where they can go, what is new. */
export interface FrameValue {
  person: { name: string; facility?: string; color?: string | null; imageUrl?: string | null };
  nav: NavGroup[];
  unreadChats: number;
  notices: { items: Notice[]; newCount: number; onReadAll: () => void };
  search: SearchState;
  onSignOut: () => void;
  links: Record<"home" | "apps" | "account" | "chat" | "notices" | "search" | "profile" | "verification" | "facilities" | "history" | "settings", Href>;
}

export const FRAME_LINKS: FrameValue["links"] = Object.fromEntries(
  Object.entries({
    home: "/",
    apps: "/apps",
    account: "/account",
    chat: "/chat",
    notices: "/notifications",
    search: "/search",
    profile: "/profile",
    verification: "/verification",
    facilities: "/facilities",
    history: "/history",
    settings: "/settings",
  }).map(([name, path]) => [name, path as Href]),
) as FrameValue["links"];

export const FrameContext = createContext<FrameValue | null>(null);

export function useFrame(): FrameValue {
  const frame = useContext(FrameContext);
  if (!frame) throw new Error("This page needs to be inside AppFrame.");
  return frame;
}
