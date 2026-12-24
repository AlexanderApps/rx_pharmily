import React from "react";
import type { SidePanelLayoutProps } from "@/shared/components/side-panel.types";

// Native stub: the panel is web-only (see side-panel.web.tsx). Native
// screens never open it, so the main content renders as-is.
export default function SidePanelLayout({ children }: SidePanelLayoutProps): React.ReactElement {
  return <>{children}</>;
}
