/** Corner radii from docs/DESIGN_DIRECTION.md. */
export const Radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 28, // sheets, mobile dialogs
  full: 9999,
} as const;

export type RadiusToken = keyof typeof Radii;
