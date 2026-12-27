import { Redirect, router, type Href } from "expo-router";
import { ScrollView } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Sheet } from "@/shared/ui/sheet";
import { chatHref } from "./chat-href";
import { ChatPicker } from "./chat-picker";

/** A page of its own on a phone. A PC opens the dialog over the chats. */
export function NewChatScreen() {
  const isPhone = useLayout() === "phone";
  if (!isPhone) return <Redirect href={"/chat/record?new=1" as Href} />;
  return (
    <FeatureGate feature="RxChat" title="New chat">
      <Page title="New chat" back={{ label: "Chats", href: "/chat" as Href }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pt-3">
          {/* Going back from the chat leads to the list, not here. */}
          <ChatPicker onPick={(id) => router.replace(chatHref(id))} />
        </ScrollView>
      </Page>
    </FeatureGate>
  );
}

export function NewChatDialog({ isOpen, onClose, onPick }: { isOpen: boolean; onClose: () => void; onPick: (id: string) => void }) {
  return (
    <Sheet title="New chat" isOpen={isOpen} onClose={onClose} isTall>
      <ChatPicker onPick={onPick} />
    </Sheet>
  );
}
