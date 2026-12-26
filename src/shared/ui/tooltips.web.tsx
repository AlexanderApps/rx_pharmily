import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const DELAY = 500;

/**
 * Shows the name of an icon button under it, on hover or when reached with Tab. One for
 * the whole app: it watches for anything marked data-tip (see icon-button.tsx).
 */
export function Tooltips() {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tipped = (event: Event) => (event.target as Element | null)?.closest?.<HTMLElement>("[data-tip]") ?? null;
    const hide = () => {
      clearTimeout(timer);
      setTarget(null);
    };
    const hover = (event: PointerEvent) => {
      const next = event.pointerType === "mouse" ? tipped(event) : null;
      hide();
      if (next) timer = setTimeout(() => setTarget(next), DELAY);
    };
    const focus = (event: FocusEvent) => {
      const next = tipped(event);
      if (next?.matches(":focus-visible")) setTarget(next);
    };
    document.addEventListener("pointerover", hover);
    document.addEventListener("focusin", focus);
    for (const name of ["pointerdown", "focusout", "keydown"]) document.addEventListener(name, hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("focusin", focus);
      for (const name of ["pointerdown", "focusout", "keydown"]) document.removeEventListener(name, hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  return target?.isConnected ? <Tip key={target.dataset.tip} target={target} /> : null;
}

function Tip({ target }: { target: HTMLElement }) {
  const tip = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: 0, top: 0, opacity: 0 });

  useLayoutEffect(() => {
    if (!tip.current) return;
    const box = target.getBoundingClientRect();
    const { width, height } = tip.current.getBoundingClientRect();
    const middle = box.left + box.width / 2 - width / 2;
    if (target.dataset.side === "right") {
      return setPlace({ left: box.right + 8, top: box.top + box.height / 2 - height / 2, opacity: 1 });
    }
    const isLow = box.bottom + 6 + height > window.innerHeight;
    setPlace({
      left: Math.max(8, Math.min(middle, window.innerWidth - width - 8)),
      top: isLow ? box.top - height - 6 : box.bottom + 6,
      opacity: 1,
    });
  }, [target]);

  return createPortal(
    // The button already says this to screen readers.
    <div
      ref={tip}
      aria-hidden
      style={{
        position: "fixed",
        zIndex: 10001,
        padding: "4px 8px",
        borderRadius: 6,
        background: "rgb(var(--text))",
        color: "rgb(var(--page))",
        font: "500 12px/16px Inter, system-ui, sans-serif",
        whiteSpace: "nowrap",
        pointerEvents: "none",
        ...place,
      }}
    >
      {target.dataset.tip}
    </div>,
    document.body,
  );
}
