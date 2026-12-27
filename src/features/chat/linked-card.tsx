import { View } from "react-native";
import { sectionHref } from "@/features/bookmarks/api";
import { APPS, AppTile } from "@/shared/ui/app-label";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import type { BookmarkContentType } from "@/features/bookmarks/types/bookmarks.types";
import type { Linked } from "./types/chat.types";

/** The same sections have another name among the bookmarks. */
export const bookmarkType = (type: Linked["type"]): BookmarkContentType => (type === "rfq" ? "rxrfq" : type);

export const linkedHref = ({ type, id }: Linked) => sectionHref(bookmarkType(type), id);

/** A record inside a conversation, with the words it was sent with. It opens in its own section. */
export function LinkedCard({ linked, isPlain = false }: { linked: Linked; isPlain?: boolean }) {
  const { type, code, title, subtitle } = linked;
  return (
    <Tappable
      href={isPlain ? undefined : linkedHref(linked)}
      label={`${APPS[type].label}, ${title}. Opens it`}
      className="w-[290px] max-w-full flex-row items-center gap-3 rounded-2xl border border-line bg-page p-3 web:md:w-[340px] web:md:bg-surface"
      tapClassName="hover:border-faint active:bg-sunken"
    >
      <AppTile app={type} />
      <View className="min-w-0 flex-1">
        <Text kind="strong" numberOfLines={2}>
          {title || code}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={1}>
          {[code || APPS[type].label, subtitle].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </Tappable>
  );
}
