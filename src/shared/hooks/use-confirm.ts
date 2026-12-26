import { create } from "zustand";

export interface ConfirmOptions {
  /** A question: "Delete this donation?" */
  title: string;
  /** What will happen, and who will be told. */
  message?: string;
  /** The action itself, "Delete donation". Never "Yes" or "OK". */
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Shows a single button, for a message that needs no answer. */
  messageOnly?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface ConfirmState {
  pending: PendingConfirm | null;
  answer: (confirmed: boolean) => void;
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  pending: null,
  answer: (confirmed) => {
    const { pending } = get();
    set({ pending: null });
    pending?.resolve(confirmed);
  },
}));

/** Asks, and waits for the answer: `if (await confirm({ ... })) remove()`. */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    // Only one question shows at a time, so a replaced one counts as cancelled instead
    // of leaving its caller waiting forever.
    useConfirmStore.getState().answer(false);
    useConfirmStore.setState({ pending: { ...options, resolve } });
  });
}
