import React from "react";
import ScreenHeader, { type ScreenHeaderProps } from "@/shared/components/screen-header";
import { useDesktopWeb } from "@/shared/hooks/use-breakpoint";

interface DesktopHeaderProps extends ScreenHeaderProps {
  /** The screen's own header, still used by phones, native and compact web. */
  children: React.ReactNode;
}

// Many screens carry a hand-written phone header. On full-screen web this
// swaps it for the shared one, which puts the title and actions in the top bar. Everywhere else the original renders
// untouched.
const DesktopHeader: React.FC<DesktopHeaderProps> = ({ children, ...header }) =>
  useDesktopWeb() ? <ScreenHeader {...header} /> : <>{children}</>;

export default DesktopHeader;
