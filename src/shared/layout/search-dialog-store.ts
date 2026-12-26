import { create } from "zustand";

/** Whether the PC's search is open. Ctrl K and the box in the top bar both open it. */
export const useSearchDialog = create<{ isOpen: boolean; open: () => void; close: () => void }>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
