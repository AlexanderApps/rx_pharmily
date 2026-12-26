type Guard = () => boolean;
type OnKept = (leave: () => void) => void;

let guards: { mustStay: Guard; onKept: OnKept }[] = [];
let isReturning = false;

// The router listens to the same event, and whoever listens first hears it first. That is
// why this runs as soon as the app loads (see app/_layout.tsx) and not when a form opens.
if (typeof window !== "undefined") {
  window.addEventListener("popstate", (event) => {
    if (isReturning) {
      isReturning = false;
      event.stopImmediatePropagation();
      return;
    }
    const guard = guards.find((one) => one.mustStay());
    if (!guard) return;
    // The address has already changed. Put it back, without the router noticing either.
    event.stopImmediatePropagation();
    isReturning = true;
    window.history.go(1);
    guard.onKept(() => window.history.back());
  });
}

/** `onKept` is told that the page was kept, and gets the way to leave after all. */
export function guardBrowserBack(mustStay: Guard, onKept: OnKept): () => void {
  const guard = { mustStay, onKept };
  guards = [...guards, guard];
  return () => {
    guards = guards.filter((one) => one !== guard);
  };
}
