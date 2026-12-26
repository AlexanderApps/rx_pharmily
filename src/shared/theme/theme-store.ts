import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemeMode = "light" | "dark" | "system";

interface ThemeState {
  /** What the person picked. "system" follows the device. */
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

// The name and shape match the current app, so people keep their choice after updating.
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeMode: "system",
      setThemeMode: (themeMode) => set({ themeMode }),
    }),
    {
      name: "rxpharmily-theme",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ themeMode }) => ({ themeMode }),
      // The pages are first rendered on a server, where there is nothing to read.
      skipHydration: true,
    },
  ),
);
