import { create } from "zustand";
import { usePathname, type Href } from "expo-router";
import { useDesktopWeb } from "@/shared/hooks/use-breakpoint";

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

// Sections whose page header lives in the top bar on full-screen web, with the
// name shown before the title on their inner pages.
const SECTIONS: Record<string, { label: string; href: Href }> = {
  rfqs: { label: "RxRFQs", href: "/rfqs" },
};

export function topBarSection(pathname: string) {
  return SECTIONS[pathname.split("/")[1] ?? ""];
}

/** Full-screen web, on a page whose title belongs in the top bar. */
export function useTopBarShowsTitle(): boolean {
  const isDesktop = useDesktopWeb();
  const pathname = usePathname();
  return isDesktop && !!topBarSection(pathname);
}
