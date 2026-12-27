import type { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { newId } from "@/shared/utils/new-id";
import { refreshChat, sendMessage, type Content } from "./api";
import type { Linked } from "./types/chat.types";

/** A message on its way, or one that didn't get there. */
export interface Outgoing extends Content {
  id: string;
  chatId: string;
  createdAt: string;
  hasFailed: boolean;
}

interface Outbox {
  messages: Outgoing[];
  /** What is written but not sent, so that looking at another conversation doesn't lose it. */
  drafts: Record<string, Content>;
}

export const EMPTY: Content = { text: "", linked: null, media: null };

export const useOutbox = create<Outbox>(() => ({ messages: [], drafts: {} }));

const patch = (id: string, change: Partial<Outgoing> | null) =>
  useOutbox.setState(({ messages }) => ({
    messages: messages.flatMap((one) => (one.id !== id ? [one] : change ? [{ ...one, ...change }] : [])),
  }));

export const setDraft = (chatId: string, change: Partial<Content>) =>
  useOutbox.setState(({ drafts }) => ({ drafts: { ...drafts, [chatId]: { ...(drafts[chatId] ?? EMPTY), ...change } } }));

/** Puts a record with what is being written, for "Message them" beside a record. */
export const attachRecord = (chatId: string, linked: Linked) => setDraft(chatId, { linked });

async function deliver(client: QueryClient, userId: string, message: Outgoing): Promise<boolean> {
  try {
    await sendMessage(message.id, message.chatId, userId, message);
  } catch {
    patch(message.id, { hasFailed: true });
    return false;
  }
  await refreshChat(client, message.chatId, userId).catch(() => {});
  patch(message.id, null);
  return true;
}

/** It shows at once. The id is made here, so trying again can't send it twice. */
export function send(client: QueryClient, userId: string, chatId: string, content: Content): Promise<boolean> {
  const message = { ...content, id: newId(), chatId, createdAt: new Date().toISOString(), hasFailed: false };
  useOutbox.setState(({ messages }) => ({ messages: [...messages, message] }));
  return deliver(client, userId, message);
}

export function sendAgain(client: QueryClient, userId: string, message: Outgoing): Promise<boolean> {
  patch(message.id, { hasFailed: false });
  return deliver(client, userId, message);
}

export const discard = (id: string) => patch(id, null);

/** The next person to sign in on this device starts clean. */
export const clearOutbox = () => useOutbox.setState({ messages: [], drafts: {} });
