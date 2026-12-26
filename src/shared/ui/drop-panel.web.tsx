import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLayout } from "@/shared/layout/use-layout";
import type { DropPanelProps } from "./drop-panel";
import { Sheet } from "./sheet";

const GAP = 6;
const EDGE = 8;
const TALLEST = 480;

export function DropPanel(props: DropPanelProps) {
  const layout = useLayout();
  if (layout === "phone") {
    const { title, isOpen, onClose, isTall, children } = props;
    return <Sheet {...{ title, isOpen, onClose, isTall, children }} />;
  }
  return props.isOpen ? <UnderField {...props} /> : null;
}

function UnderField({ title, onClose, anchor, minWidth = 0, isAtEnd = false, id, holdsFocus = false, children }: DropPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ opacity: 0 });
  const field = anchor.current as unknown as HTMLElement | null;

  // Under the field, or above it when there is no room below. Follows it while scrolling.
  useLayoutEffect(() => {
    if (!field) return;
    const update = () => {
      const box = field.getBoundingClientRect();
      const height = panel.current?.scrollHeight ?? 0;
      const width = Math.max(box.width, minWidth);
      const below = window.innerHeight - box.bottom - GAP - EDGE;
      const above = box.top - GAP - EDGE;
      const goesUp = below < Math.min(height, TALLEST) && above > below;
      setPlace({
        opacity: 1,
        width,
        left: Math.max(EDGE, Math.min(isAtEnd ? box.right - width : box.left, window.innerWidth - width - EDGE)),
        maxHeight: Math.min(TALLEST, goesUp ? above : below),
        ...(goesUp ? { bottom: window.innerHeight - box.top + GAP } : { top: box.bottom + GAP }),
      });
    };
    update();
    const observer = new ResizeObserver(update);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [field, minWidth, isAtEnd]);

  useEffect(() => {
    const press = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !field?.contains(target)) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      // A dialog closes when Escape is let go. This press was for the panel only.
      window.addEventListener("keyup", (up) => up.stopImmediatePropagation(), { capture: true, once: true });
      onClose();
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [field, onClose]);

  useEffect(() => {
    if (!holdsFocus) return;
    const box = panel.current;
    box?.focus({ preventScroll: true });
    // Past the last button, or closed: back to the button that opened it.
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const stops = [...(box?.querySelectorAll<HTMLElement>("a,button,input,[tabindex='0']") ?? [])];
      const edge = event.shiftKey ? stops[0] : stops.at(-1);
      if (document.activeElement !== edge && !(event.shiftKey && document.activeElement === box)) return;
      event.preventDefault();
      onClose();
    };
    box?.addEventListener("keydown", key);
    return () => {
      box?.removeEventListener("keydown", key);
      if (box?.contains(document.activeElement) || document.activeElement === document.body) {
        (field?.querySelector<HTMLElement>("[tabindex='0'],button") ?? field)?.focus();
      }
    };
  }, [field, holdsFocus, onClose]);

  return createPortal(
    <div
      ref={panel}
      tabIndex={holdsFocus ? -1 : undefined}
      id={id}
      role={id ? undefined : "dialog"}
      aria-label={id ? undefined : title}
      // Keeps the cursor in the field while something here is clicked.
      onMouseDown={holdsFocus ? undefined : (event) => event.preventDefault()}
      style={{
        position: "fixed",
        zIndex: 10000,
        boxSizing: "border-box",
        outline: "none",
        overflowY: "auto",
        border: "1px solid rgb(var(--line))",
        borderRadius: 10,
        background: "rgb(var(--surface))",
        boxShadow: "0 8px 24px rgba(16, 21, 29, 0.18)",
        ...place,
      }}
    >
      {children}
    </div>,
    // Inside the dialog that holds the field, if there is one, so the dialog's hold on
    // the keyboard includes the panel.
    field?.closest('[aria-modal="true"]') ?? document.body,
  );
}
