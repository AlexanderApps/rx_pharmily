import type { Href } from "expo-router";
import { Platform } from "react-native";

type Params = Record<string, string | string[] | undefined>;

/** The page someone wanted before they were asked to sign in. Nothing for Home, where they go anyway. */
export function nextParam(pathname: string, params: Params): string | undefined {
  if (pathname === "/") return undefined;
  // A page's own parts, such as [...rest], come as lists. They are in the pathname already.
  const own = Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  const query = own.map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`).join("&");
  return query ? `${pathname}?${query}` : pathname;
}

const PUBLIC = ["/sign-in", "/sign-up", "/forgot-password", "/terms", "/privacy"];

// The router only knows the first page's address once that page is on screen, and before
// signing in it never is. So it is kept from the moment the app was opened.
let opened =
  Platform.OS === "web" && typeof window !== "undefined" && !PUBLIC.includes(window.location.pathname)
    ? window.location.pathname + window.location.search
    : undefined;

export function openedPage(): string | undefined {
  return opened === "/" ? undefined : opened;
}

/** Someone is in. If they are signed out later, the page they are on counts, not the first one. */
export function forgetOpenedPage(): void {
  opened = undefined;
}

/** Only pages of this app. A link someone made up can't send people to another site. */
export function nextHref(next: string | string[] | undefined): Href {
  const isOwn = typeof next === "string" && /^\/(?![/\\])/.test(next);
  return (isOwn ? next : "/") as Href;
}
