/** Asked before the browser's back button leaves a page. True keeps it. The app has no such button. */
export function guardBrowserBack(_guard: () => boolean, _onKept: (leave: () => void) => void): () => void {
  return () => {};
}
