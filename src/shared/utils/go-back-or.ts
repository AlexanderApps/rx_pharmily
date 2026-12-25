import { router, type Href } from "expo-router";

/**
 * Back to the previous screen, or to `fallback` when there is none: a page
 * opened straight from a link has no history, and router.back() then does
 * nothing.
 */
export function goBackOr(fallback: Href): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
