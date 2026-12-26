import { SvgXml } from "react-native-svg";
import { LOGO_MARK_SVG } from "@/shared/assets/logo-mark";

// Android's SVG reader trips over the written-out line breaks in the paths.
const LOGO = LOGO_MARK_SVG.replace(/&#xA;/g, " ");

export function Logo({ size = 32 }: { size?: number }) {
  return <SvgXml xml={LOGO} width={size} height={size} aria-hidden />;
}
