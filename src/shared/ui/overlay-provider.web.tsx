import type { PropsWithChildren } from "react";
import { Tooltips } from "./tooltips.web";

/** Sheets and panels place themselves in the browser: see sheet.web.tsx and drop-panel.web.tsx. */
export function OverlayProvider({ children }: PropsWithChildren) {
  return (
    <>
      {children}
      <Tooltips />
    </>
  );
}
