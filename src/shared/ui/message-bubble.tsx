import { View } from "react-native";
import { formatDayAndTime } from "@/shared/utils/format-date";
import { Text } from "./text";

interface MessageBubbleProps {
  text: string;
  isMine: boolean;
  /** Who wrote it. Over it, or for one on my side after the time. */
  sender?: string;
  at: string;
}

/** One message in a talk about a request. RxChat has its own, with what can be done to a message. */
export function MessageBubble({ text, isMine, sender, at }: MessageBubbleProps) {
  return (
    <View className={`gap-1 ${isMine ? "items-end" : "items-start"}`}>
      {sender && !isMine ? (
        <Text kind="small" tone="faint" className="pl-1 font-semibold">
          {sender}
        </Text>
      ) : null}
      <View className={`max-w-[290px] rounded-2xl px-3.5 py-2.5 web:md:max-w-[480px] ${isMine ? "bg-primary" : "bg-sunken"}`}>
        <Text tone={isMine ? "onPrimary" : "text"} selectable>
          {text}
        </Text>
      </View>
      <Text kind="small" tone="faint" className="px-1">
        {[formatDayAndTime(at), isMine ? sender : null].filter(Boolean).join(" · ")}
      </Text>
    </View>
  );
}
