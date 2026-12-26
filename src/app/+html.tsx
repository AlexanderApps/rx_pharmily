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

/* Scrollbars: thin, no arrow buttons, no grey track, coloured for the theme. */
html{color-scheme:light;--sb-thumb:rgba(15,23,42,.24);--sb-thumb-hover:rgba(15,23,42,.42)}
@media (prefers-color-scheme:dark){html:not([data-theme=light]){color-scheme:dark;--sb-thumb:rgba(255,255,255,.2);--sb-thumb-hover:rgba(255,255,255,.36)}}
html[data-theme=dark]{color-scheme:dark;--sb-thumb:rgba(255,255,255,.2);--sb-thumb-hover:rgba(255,255,255,.36)}
html[data-theme=light]{color-scheme:light;--sb-thumb:rgba(15,23,42,.24);--sb-thumb-hover:rgba(15,23,42,.42)}
*::-webkit-scrollbar{width:10px;height:10px}
*::-webkit-scrollbar-track,*::-webkit-scrollbar-corner{background:transparent}
*::-webkit-scrollbar-thumb{background:var(--sb-thumb);border-radius:8px;border:2px solid transparent;background-clip:content-box}
*::-webkit-scrollbar-thumb:hover{background:var(--sb-thumb-hover);background-clip:content-box}
*::-webkit-scrollbar-button{display:none;width:0;height:0}
@supports (-moz-appearance:none){*{scrollbar-width:thin;scrollbar-color:var(--sb-thumb) transparent}}

/* Text fields on the desktop layout: the focus ring goes around the whole field, not
   the bare text area inside it. A field is either an input with its own rounded box,
   or a rounded box (or one marked data-field) holding a plain input, often with an icon. */
html{--focus:#0066CC;--focus-glow:rgba(0,102,204,.18)}
@media (prefers-color-scheme:dark){html:not([data-theme=light]){--focus:#8DBBFF;--focus-glow:rgba(141,187,255,.22)}}
html[data-theme=dark]{--focus:#8DBBFF;--focus-glow:rgba(141,187,255,.22)}
@media (min-width:768px){
:is(input,textarea)[class*=rounded]:focus,
:is([class*=rounded],[data-field]):has(>:is(input,textarea):not([class*=rounded]):focus){outline:1px solid var(--focus)!important;outline-offset:-1px!important;box-shadow:0 0 0 3px var(--focus-glow)!important}
:is([class*=rounded],[data-field])>:is(input,textarea):not([class*=rounded]):focus,
[data-field=plain]:focus{outline:none!important}
}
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
