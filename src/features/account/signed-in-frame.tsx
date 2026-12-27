import { useEffect, useState, type ReactNode } from "react";
import { useWaitingCounts } from "@/features/admin/queues";
import { canSee, hasProfessionalPages, useMe } from "@/features/auth/me";
import { signOut } from "@/features/auth/session-store";
import { SendInChatSheet } from "@/features/chat/send-in-chat-sheet";
import { useChats, useLiveChats } from "@/features/chat/use-chats";
import { countsOf, useWaitingForMe } from "@/features/home/waiting";
import { PersonSheet } from "@/features/people/person-sheet";
import { addPushDevice, useOpenedPush } from "@/features/notifications/push";
import { useLiveNotices, useNotices } from "@/features/notifications/use-notices";
import { AppFrame } from "@/shared/layout/app-frame";
import { FRAME_LINKS, type FrameValue } from "@/shared/layout/frame-context";
import { navFor } from "@/shared/layout/nav";
import { timeAgo } from "@/shared/utils/time-ago";
import { findPages } from "./find-pages";

/** The sidebar, top bar and tabs with the signed-in person's own names, pages and notifications. */
export function SignedInFrame({ children }: { children: ReactNode }) {
  const me = useMe();
  const counts = useWaitingCounts(me.isAdmin);
  const waiting = useWaitingForMe();
  const { list, newCount, readOne, readAll } = useNotices();
  const { newCount: unreadChats } = useChats();
  const [text, setText] = useState("");
  useLiveNotices();
  useLiveChats();
  useOpenedPush();
  useEffect(() => void addPushDevice(), [me.id]);

  const nav = navFor({
    hasFeature: (feature) => canSee(me, feature),
    hasCommunity: hasProfessionalPages(me),
    isAdmin: me.isAdmin,
    counts: { ...counts, ...countsOf(waiting) },
  });

  const value: FrameValue = {
    person: { name: me.fullName, facility: me.facilities[0]?.name, color: me.color, imageUrl: me.imageUrl },
    nav,
    unreadChats,
    notices: {
      items: list.items.map(({ body, createdAt, ...notice }) => ({
        ...notice,
        note: `${body} · ${timeAgo(createdAt)}`,
        onOpen: notice.isNew ? () => readOne(notice.id) : undefined,
      })),
      newCount,
      onReadAll: readAll,
    },
    search: { text, onChange: setText, groups: findPages(nav, text), isSearching: false },
    onSignOut: () => void signOut(),
    links: FRAME_LINKS,
  };
  return (
    <AppFrame value={value}>
      {children}
      <SendInChatSheet />
      <PersonSheet />
    </AppFrame>
  );
}
