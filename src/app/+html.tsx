import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";
import { BASE_CSS, THEME_CSS, THEME_SCRIPT } from "@/shared/theme/web-css";

// Web only: the page every screen is served in.
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>RxPharmily</title>
        <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS + BASE_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
