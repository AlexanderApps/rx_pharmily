import { createPortal } from "react-dom";
import { useToastStore } from "@/shared/hooks/use-toast";
import { Toasts } from "./toast";

/** Added to the page when there is something to say, so it lies above any open dialog. */
export function ToastLayer() {
  const id = useToastStore((state) => state.current?.id);
  if (!id) return null;
  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 10002, pointerEvents: "none", display: "flex" }}>
      <Toasts />
    </div>,
    document.body,
    String(id),
  );
}
