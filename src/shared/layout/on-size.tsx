import type { ReactNode } from "react";
import { useLayout } from "./use-layout";

// For a page that puts the same parts in another order, or works another way, on a phone.
// Sizes alone are classes: the phone's first, then `web:md:`.

export function OnPhone({ children }: { children: ReactNode }) {
  return useLayout() === "phone" ? children : null;
}

export function OnLarge({ children }: { children: ReactNode }) {
  return useLayout() === "phone" ? null : children;
}
