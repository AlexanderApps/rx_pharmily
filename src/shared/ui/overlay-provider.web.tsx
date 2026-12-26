import type { PropsWithChildren } from "react";
import { ConfirmSheet } from "./confirm-sheet";
import { ToastLayer } from "./toast-layer";
import { Tooltips } from "./tooltips.web";

/** Sheets and panels place themselves in the browser: see sheet.web.tsx and drop-panel.web.tsx. */
export function OverlayProvider({ children }: PropsWithChildren) {
  return (
    <>
      {children}
      <ConfirmSheet />
      <ToastLayer />
      <Tooltips />
    </>
  );
}
