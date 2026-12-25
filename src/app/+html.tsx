import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

// Web only: the HTML shell that every page is served in. It paints the page
// background before any JavaScript runs, so a full reload in dark mode does not
// flash white while the app boots. Colours mirror shared/constants/theme.ts:
// `background` on narrow screens, `canvas` from 768px up (the desktop layout).
const CSS = `
html{background:#ffffff}
@media (min-width:768px){html{background:#F6F7F9}}
@media (prefers-color-scheme:dark){html:not([data-theme=light]){background:#000000}}
@media (prefers-color-scheme:dark) and (min-width:768px){html:not([data-theme=light]){background:#0E1013}}
html[data-theme=dark]{background:#000000}
@media (min-width:768px){html[data-theme=dark]{background:#0E1013}}
html[data-theme=light]{background:#ffffff}
@media (min-width:768px){html[data-theme=light]{background:#F6F7F9}}
`;

// Reads the saved appearance choice (see features zustand store "rxpharmily-theme")
// and marks <html> with it. "system" or nothing saved leaves the OS setting in charge.
const THEME_SCRIPT = `
try {
  var saved = JSON.parse(localStorage.getItem("rxpharmily-theme") || "null");
  var mode = saved && saved.state && saved.state.themeMode;
  if (mode === "dark" || mode === "light") document.documentElement.setAttribute("data-theme", mode);
} catch (e) {}
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: CSS }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
