import { LARGE_FROM } from "@/shared/layout/breakpoints";
import { COLOR_NAMES, LARGE_COLORS, PHONE_COLORS, toVariables, type Palette, type Scheme } from "./tokens";

// Web only. The colours are plain CSS variables on <html>, so the page is right from
// the very first paint: no flash of white in dark mode, and no flash of the phone
// colours on a PC while the app starts.
function rule(selector: string, scheme: Scheme): string {
  const list = (colors: Palette) =>
    Object.entries(toVariables(colors)).map(([name, value]) => `${name}:${value}`).join(";");
  return (
    `${selector}{color-scheme:${scheme};${list(PHONE_COLORS[scheme])}}` +
    `@media (min-width:${LARGE_FROM}px){${selector}{${list(LARGE_COLORS[scheme])}}}`
  );
}

export const THEME_CSS = [
  rule(":root", "light"),
  `@media (prefers-color-scheme:dark){${rule(":root:not([data-theme=light])", "dark")}}`,
  rule(":root[data-theme=dark]", "dark"),
  `:root{${COLOR_NAMES.map((name) => `--c-${name}:rgb(var(--${name}))`).join(";")}}`,
].join("\n");

export const BASE_CSS = `
@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(/fonts/inter-latin-ext.woff2) format("woff2");unicode-range:U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(/fonts/inter-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215}
html{background:rgb(var(--page))}
body{font-family:Inter,system-ui,sans-serif}

/* Focus: buttons and links get a 2px ring. A field gets it around its whole box, and
   a box holding a plain input is marked data-field. */
:focus{outline:none}
:focus-visible{outline:2px solid rgb(var(--primary));outline-offset:2px}
:is(input,textarea):focus,:is(input,textarea):focus-visible{outline:none}
[data-field]:focus-within{outline:1px solid rgb(var(--primary));outline-offset:-1px;box-shadow:0 0 0 3px rgb(var(--primary)/.2)}

/* Scrollbars: thin, no arrows, no track. */
*::-webkit-scrollbar{width:10px;height:10px}
*::-webkit-scrollbar-track,*::-webkit-scrollbar-corner{background:transparent}
*::-webkit-scrollbar-thumb{background:rgb(var(--strong));border-radius:8px;border:2px solid transparent;background-clip:content-box}
*::-webkit-scrollbar-button{display:none;width:0;height:0}
@supports (-moz-appearance:none){*{scrollbar-width:thin;scrollbar-color:rgb(var(--strong)) transparent}}
`;

// Runs before the first paint. "system", or nothing saved, leaves the device in charge.
export const THEME_SCRIPT = `
try {
  var saved = JSON.parse(localStorage.getItem("rxpharmily-theme") || "null");
  var mode = saved && saved.state && saved.state.themeMode;
  if (mode === "dark" || mode === "light") document.documentElement.setAttribute("data-theme", mode);
} catch (e) {}
`;
