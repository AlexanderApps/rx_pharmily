import { useViewportWidth } from "@/shared/hooks/use-breakpoint";
import { useSidebarCollapsed } from "@/shared/hooks/use-sidebar-state";

/**
 * Width available to routed content: viewport width minus the current
 * sidebar width (0 at `compact`, where the sidebar is an overlay drawer).
 * Shares the collapsed state with the sidebar, so it updates when the
 * sidebar is toggled. Same pre-hydration behaviour as useViewportWidth (0).
 *
 * On native there is no sidebar, so this equals the window width.
 */
export function useContentWidth(): number {
  const viewport = useViewportWidth();
  const { width } = useSidebarCollapsed();
  return Math.max(0, viewport - width);
}
