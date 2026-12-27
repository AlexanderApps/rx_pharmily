import { View } from "react-native";
import { Sheet } from "@/shared/ui/sheet";
import { ChatPicker } from "./chat-picker";
import { LinkedCard } from "./linked-card";
import { useSendInChat, writeAbout } from "./send-in-chat";

const close = () => useSendInChat.setState({ linked: null });

/** Who to send a record to. Once, in the frame. */
export function SendInChatSheet() {
  const linked = useSendInChat((state) => state.linked);
  return (
    <Sheet title="Send in a chat" note="You can add a few words before it goes." isOpen={!!linked} onClose={close} isTall>
      {linked ? (
        <>
          <View className="px-4 pb-3.5 pt-1 web:md:px-5">
            <LinkedCard linked={linked} isPlain />
          </View>
          <ChatPicker
            hasChats
            onPick={(chatId) => {
              close();
              writeAbout(chatId, linked);
            }}
          />
        </>
      ) : null}
    </Sheet>
  );
}
