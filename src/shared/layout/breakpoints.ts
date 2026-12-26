// The four sizes from the approved layout plan. Only the frames in shared/layout read
// these: a screen is given its place and never decides its own width.
export type Layout = "phone" | "tablet" | "pc" | "large";

export const LARGE_FROM = 768;
export const PC_FROM = 1280;
export const EXTRA_FROM = 1600;

export function layoutFor(width: number): Layout {
  if (width >= EXTRA_FROM) return "large";
  if (width >= PC_FROM) return "pc";
  if (width >= LARGE_FROM) return "tablet";
  return "phone";
}
