import { View } from "react-native";
import { MessageBubble } from "@/shared/ui/message-bubble";

export interface TalkMessage {
  id: string;
  text: string;
  /** On the right: my own, and for an admin what any admin wrote. */
  isMine: boolean;
  createdAt: string;
  /** Who wrote it. */
  name?: string;
}

/** The messages about one request, the oldest first. On a PC they stand on the field under them. */
export function Talk({ messages }: { messages: TalkMessage[] }) {
  return (
    <View className="flex-1 gap-3.5 web:md:justify-end">
      {messages.map(({ id, text, isMine, name, createdAt }) => (
        <MessageBubble key={id} text={text} isMine={isMine} sender={name} at={createdAt} />
      ))}
    </View>
  );
}
