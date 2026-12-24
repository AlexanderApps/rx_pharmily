import { Platform } from "react-native";
import { create } from "zustand";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";

// Web-only (the sidebar only exists in web-app-shell.tsx). Single source of
// truth for the desktop sidebar's collapsed state, shared by web-sidebar.tsx
// and useContentWidth so neither keeps its own copy.

export const SIDEBAR_WIDTH_EXPANDED = 240;
export const SIDEBAR_WIDTH_COLLAPSED = 72;

const SIDEBAR_COLLAPSED_KEY = "rxpharmily:sidebar-collapsed";

// null = the user has never chosen, so the breakpoint default applies
// (rail at `regular`, expanded at `wide`). A stored value always wins.
// window.localStorage is read synchronously for the same reason the old
// in-component version did (no expanded-then-snap flash); it is guarded for
// server rendering (Expo Router renders web once in Node) and for browsers
// that throw on storage access.
function readPersistedPreference(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (stored === "true") return true;
    if (stored === "false") return false;
    return null;
  } catch {
    return null;
  }
}

function persistPreference(value: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, value ? "true" : "false");
  } catch {
    // A failed write shouldn't break the toggle; it just won't persist.
  }
}

interface SidebarState {
  preference: boolean | null;
  setPreference: (value: boolean) => void;
}

export const useSidebarStore = create<SidebarState>((set) => ({
  preference: readPersistedPreference(),
  setPreference: (value) => {
    persistPreference(value);
    set({ preference: value });
  },
}));

/**
 * Resolved sidebar state for the current breakpoint. At `compact` the
 * sidebar is an overlay drawer: never collapsed, and it takes no layout width.
 */
export function useSidebarCollapsed(): {
  collapsed: boolean;
  setCollapsed: (value: boolean) => void;
  width: number;
} {
  const breakpoint = useBreakpoint();
  const preference = useSidebarStore((state) => state.preference);
  const setCollapsed = useSidebarStore((state) => state.setPreference);

  if (Platform.OS !== "web" || breakpoint === "compact") {
    return { collapsed: false, setCollapsed, width: 0 };
  }
  const collapsed = preference ?? breakpoint === "regular";
  return {
    collapsed,
    setCollapsed,
    width: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED,
  };
}
