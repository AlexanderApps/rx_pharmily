import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";
import type { ColorName } from "@/shared/theme/tokens";

export type TextKind = "title" | "section" | "body" | "strong" | "button" | "label" | "help" | "small" | "bare";

// Sizes from the approved type scale. Body text is a little larger on phones.
// Inter is for the web; phones use their own system font.
const KINDS: Record<TextKind, string> = {
  title: "text-phone-title font-bold web:md:text-title web:md:font-semibold",
  section: "text-section font-semibold",
  body: "text-body web:md:text-body-pc",
  strong: "text-body font-semibold web:md:text-body-pc",
  button: "text-[16px] leading-5 font-semibold web:md:text-body-pc",
  label: "text-[14px] leading-[18px] font-medium web:md:text-label",
  help: "text-label",
  small: "text-small",
  /** No size of its own, for the few places that set one, such as the letters in a picture. */
  bare: "",
};

const TONES = {
  text: "text-text",
  quiet: "text-quiet",
  faint: "text-faint",
  primary: "text-primary",
  onPrimary: "text-onPrimary",
  onTint: "text-onTint",
  white: "text-white",
  onToast: "text-onToast",
  toastAction: "text-toastAction",
  amber: "text-amber",
  green: "text-green",
  red: "text-red",
  rfq: "text-rfq",
  mediscope: "text-mediscope",
  donation: "text-donation",
  job: "text-job",
  link: "text-link",
  chat: "text-chat",
  ad: "text-ad",
} as const satisfies Partial<Record<ColorName, string>>;

interface TextProps extends NativeTextProps {
  kind?: TextKind;
  /** The colour. A colour class in className would lose to this one. */
  tone?: keyof typeof TONES;
}

export function Text({ kind = "body", tone = "text", className = "", ...props }: TextProps) {
  return <NativeText className={`web:font-sans ${KINDS[kind]} ${TONES[tone]} ${className}`} {...props} />;
}
