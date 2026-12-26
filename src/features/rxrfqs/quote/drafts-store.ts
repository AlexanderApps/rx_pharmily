import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import type { QuoteDraft } from "./quote-draft";

/**
 * Quotes that are being written, kept on this device only. In the database a draft would
 * already alert whoever asked and show them the prices.
 */
interface DraftsState {
  drafts: Record<string, QuoteDraft>;
  set: (key: string, draft: QuoteDraft) => void;
  change: (key: string, how: (draft: QuoteDraft) => QuoteDraft) => void;
  remove: (key: string) => void;
}

const WAIT = 300;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const place = (key: string) => `quote-draft:${key}`;

/** One per person and request, because a computer in a pharmacy is shared. */
export const draftKey = (userId: string, requestId: string) => `${userId}:${requestId}`;

function store(key: string, draft: QuoteDraft) {
  clearTimeout(timers.get(key));
  timers.set(
    key,
    setTimeout(() => void AsyncStorage.setItem(place(key), JSON.stringify(draft)).catch(() => {}), WAIT),
  );
}

export const useQuoteDrafts = create<DraftsState>((set, get) => ({
  drafts: {},
  set: (key, draft) => {
    set({ drafts: { ...get().drafts, [key]: draft } });
    store(key, draft);
  },
  change: (key, how) => {
    const draft = get().drafts[key];
    if (draft) get().set(key, how(draft));
  },
  remove: (key) => {
    clearTimeout(timers.get(key));
    const { [key]: _, ...drafts } = get().drafts;
    set({ drafts });
    void AsyncStorage.removeItem(place(key)).catch(() => {});
  },
}));

/** Null when there is none, or when it can't be read any more. */
export async function readDraft(key: string): Promise<QuoteDraft | null> {
  try {
    const text = await AsyncStorage.getItem(place(key));
    const draft = text ? (JSON.parse(text) as QuoteDraft) : null;
    return draft?.id && Array.isArray(draft.lines) && Array.isArray(draft.costs) ? draft : null;
  } catch {
    return null;
  }
}
