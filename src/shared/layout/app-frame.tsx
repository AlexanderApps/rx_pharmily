import type { ReactNode } from "react";
import { FrameContext, type FrameValue } from "./frame-context";

/** Around every page of a signed-in person. On phones the pages bring their own header and tabs. */
export function AppFrame({ value, children }: { value: FrameValue; children: ReactNode }) {
  return <FrameContext.Provider value={value}>{children}</FrameContext.Provider>;
}
