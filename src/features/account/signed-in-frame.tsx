import { useEffect, useState, type ReactNode } from "react";
import { canSee, hasProfessionalPages, useMe } from "@/features/auth/me";
import { signOut } from "@/features/auth/session-store";
import { addPushDevice, useOpenedPush } from "@/features/notifications/push";
import { useLiveNotices, useNotices } from "@/features/notifications/use-notices";
import { AppFrame } from "@/shared/layout/app-frame";
import { FRAME_LINKS, type FrameValue } from "@/shared/layout/frame-context";
import { navFor } from "@/shared/layout/nav";
import { timeAgo } from "@/shared/utils/time-ago";
import { findPages } from "./find-pages";
import { useWaitingCounts } from "./waiting-counts";

/** The sidebar, top bar and tabs with the signed-in person's own names, pages and notifications. */
export function SignedInFrame({ children }: { children: ReactNode }) {
  const me = useMe();
  const counts = useWaitingCounts(me.isAdmin);
  const { list, newCount, readOne, readAll } = useNotices();
  const [text, setText] = useState("");
  useLiveNotices();
  useOpenedPush();
  useEffect(() => void addPushDevice(), [me.id]);

  const nav = navFor({
    hasFeature: (feature) => canSee(me, feature),
    hasCommunity: hasProfessionalPages(me),
    isAdmin: me.isAdmin,
    counts,
  });

  const value: FrameValue = {
    person: { name: me.fullName, facility: me.facility ?? undefined, color: me.color, imageUrl: me.imageUrl },
    nav,
    unreadChats: 0,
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
  return <AppFrame value={value}>{children}</AppFrame>;
}
