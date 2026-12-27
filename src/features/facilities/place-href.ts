import type { Href } from "expo-router";
import type { PlaceKind } from "./place";

export const PLACES = "/facilities" as Href;

/** The page of one facility or organization. */
export const placeHref = (kind: PlaceKind, id: string): Href =>
  `/${kind === "facility" ? "facilities" : "organizations"}/record?id=${encodeURIComponent(id)}` as Href;
