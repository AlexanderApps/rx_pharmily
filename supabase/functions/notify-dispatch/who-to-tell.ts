// Who hears about a chat message. Plain, so that it can be tested without a server
// (src/features/notifications/who-to-tell.test.ts).

export interface ChatReaders {
  senderId: string;
  /** When the message was sent. */
  sentAt: string;
  /** Everyone who can read the conversation. A member of a facility may never have opened it. */
  readerIds: string[];
  /** How far each one has read. */
  lastRead: { user_id: string; last_read_at: string | null }[];
  /** Notifications about this conversation they haven't looked at. */
  waiting: { user_id: string; created_at: string }[];
  /** Who switched these off. */
  offIds: string[];
}

const time = (value: string | null | undefined) => (value ? new Date(value).getTime() : 0);

/**
 * Not someone who has read it already, because the chat is open in front of them. And not someone
 * who still has one waiting: ten messages in a row ring once.
 */
export function whoToTell({ senderId, sentAt, readerIds, lastRead, waiting, offIds }: ChatReaders): string[] {
  const readUntil = new Map(lastRead.map((row) => [row.user_id, time(row.last_read_at)]));
  return [...new Set(readerIds)].filter((id) => {
    if (id === senderId || offIds.includes(id)) return false;
    const read = readUntil.get(id) ?? 0;
    if (read >= time(sentAt)) return false;
    return !waiting.some((row) => row.user_id === id && time(row.created_at) > read);
  });
}

/** Every admin, but not the one who did it and nobody who switched these off. */
export const adminsToTell = (adminIds: string[], actingUserId: string | null, offIds: string[]): string[] =>
  [...new Set(adminIds)].filter((id) => id !== actingUserId && !offIds.includes(id));
