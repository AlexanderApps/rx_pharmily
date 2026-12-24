/**
 * Type scale from docs/DESIGN_DIRECTION.md. Sizes and line heights are in
 * logical px. Font family is intentionally NOT set here (font decision is
 * unapproved); consumers inherit the current family.
 */
export const Typography = {
  display: { fontSize: 28, lineHeight: 36, fontWeight: "700" },
  headline: { fontSize: 24, lineHeight: 32, fontWeight: "700" },
  title: { fontSize: 20, lineHeight: 28, fontWeight: "600" },
  "title-sm": { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  "body-lg": { fontSize: 16, lineHeight: 24, fontWeight: "400" },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" },
  "body-sm": { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
  caption: { fontSize: 11, lineHeight: 16, fontWeight: "400" },
} as const;

export type TypographyVariant = keyof typeof Typography;
