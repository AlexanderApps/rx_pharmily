/**
 * Single source of feature identity colours. Not yet consumed by any screen.
 * Keys mirror the home-screen `category` names.
 */
export const FeatureColors = {
  RxRFQ: "#2563EB",
  MediScope: "#9333EA",
  Jobs: "#16A34A",
  RxLink: "#0D9488",
  RxChat: "#0891B2",
  // Approved: rose and indigo, chosen to avoid the `error` red / `warning`
  // amber semantic colours. Dark-mode variants are still TBD.
  Donations: "#DB2777",
  Ads: "#4F46E5",
} as const;

export type FeatureColorKey = keyof typeof FeatureColors;
