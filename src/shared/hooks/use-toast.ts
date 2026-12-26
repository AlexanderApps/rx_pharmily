import { create } from "zustand";

export type ToastKind = "good" | "bad" | "info";

export interface ToastAction {
  /** "Undo", "Try again", "See it" */
  label: string;
  onPress: () => void;
}

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
  action?: ToastAction;
}

interface ToastState {
  current: ToastMessage | null;
  hide: (id: number) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  current: null,
  hide: (id) => set((state) => (state.current?.id === id ? { current: null } : state)),
}));

let lastId = 0;
function show(kind: ToastKind, text: string, action?: ToastAction) {
  useToastStore.setState({ current: { id: ++lastId, kind, text, action } });
}

/**
 * A short message about what just happened. Good ones leave by themselves. Failed ones
 * stay until they are dealt with, so nobody misses that something wasn't sent.
 */
export const toast = {
  success: (text: string, action?: ToastAction) => show("good", text, action),
  error: (text: string, action?: ToastAction) => show("bad", text, action),
  info: (text: string, action?: ToastAction) => show("info", text, action),
};
