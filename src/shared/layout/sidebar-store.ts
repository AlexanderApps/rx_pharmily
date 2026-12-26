import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Only for the web, where it can be read at once, so the sidebar never jumps on opening. */
export const useSidebar = create<{ isClosed: boolean; toggle: () => void }>()(
  persist(
    (set) => ({
      isClosed: false,
      toggle: () => set((state) => ({ isClosed: !state.isClosed })),
    }),
    {
      name: "rxpharmily-sidebar",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ isClosed }) => ({ isClosed }),
    },
  ),
);
