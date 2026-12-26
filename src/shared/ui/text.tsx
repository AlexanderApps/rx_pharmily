import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";

export type TextKind = "title" | "section" | "body" | "strong" | "label" | "small";

// Sizes from the approved type scale. Body text is a little larger on phones.
// Inter is for the web; phones use their own system font.
const KINDS: Record<TextKind, string> = {
  title: "text-phone-title font-bold web:md:text-title web:md:font-semibold",
  section: "text-section font-semibold",
  body: "text-body web:md:text-body-pc",
  strong: "text-body font-semibold web:md:text-body-pc",
  label: "text-label font-medium",
  small: "text-small",
};

const TONES = {
  text: "text-text",
  quiet: "text-quiet",
  faint: "text-faint",
  primary: "text-primary",
  onPrimary: "text-onPrimary",
  amber: "text-amber",
  green: "text-green",
  red: "text-red",
} as const;

interface TextProps extends NativeTextProps {
  kind?: TextKind;
  tone?: keyof typeof TONES;
}

export function Text({ kind = "body", tone = "text", className = "", ...props }: TextProps) {
  return <NativeText className={`web:font-sans ${KINDS[kind]} ${TONES[tone]} ${className}`} {...props} />;
}
