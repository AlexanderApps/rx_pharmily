import { Link } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Button } from "@/shared/ui/button";
import { DropPanel } from "@/shared/ui/drop-panel";
import { IconButton } from "@/shared/ui/icon-button";
import { NoticeRow } from "@/shared/ui/notice-row";
import { StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { useFrame } from "./frame-context";

const SHOWN = 5;

/** The bell in the top bar, with the latest few under it. */
export function NoticesButton() {
  const { notices, links } = useFrame();
  const anchor = useRef<View>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <View ref={anchor}>
      <IconButton
        icon="bell-outline"
        label="Notifications"
        badge={notices.newCount ? "dot" : undefined}
        isExpanded={isOpen}
        onPress={() => setIsOpen(!isOpen)}
      />
      <DropPanel title="Notifications" isOpen={isOpen} onClose={close} anchor={anchor} minWidth={360} isAtEnd holdsFocus>
        <View className="min-h-12 flex-row items-center border-b border-line pl-4 pr-2">
          <Text kind="strong" className="mr-auto">
            Notifications
          </Text>
          {notices.newCount ? <Button kind="plain" label="Mark all read" onPress={notices.onReadAll} /> : null}
        </View>
        {notices.items.slice(0, SHOWN).map(({ id, onOpen, ...notice }) => (
          <NoticeRow
            key={id}
            {...notice}
            onPress={() => {
              onOpen?.();
              close();
            }}
          />
        ))}
        {notices.items.length ? (
          <Link href={links.notices} asChild>
            <Pressable role="link" onPress={close} className="min-h-11 items-center justify-center hover:bg-sunken">
              <Text tone="quiet" className="font-medium">
                See all
              </Text>
            </Pressable>
          </Link>
        ) : (
          <StateView icon="bell-outline" title="Nothing new" text="Quotes, claims and replies will show here." />
        )}
      </DropPanel>
    </View>
  );
}
