import { useEffect, type PropsWithChildren } from "react";
import { useThemeStore } from "./theme-store";

// On the web the colours are CSS variables on <html> (see web-css.ts), so this only
// keeps the saved choice on <html> up to date.
export function ThemeProvider({ children }: PropsWithChildren) {
  useEffect(() => {
    const apply = (mode: string) => {
      if (mode === "system") document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", mode);
    };
    const stop = useThemeStore.subscribe((state) => apply(state.themeMode));
    void useThemeStore.persist.rehydrate();
    return stop;
  }, []);

  return <>{children}</>;
}
