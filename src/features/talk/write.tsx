import { useState } from "react";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { MessageField } from "@/shared/ui/message-field";
import { Text } from "@/shared/ui/text";
import { newId } from "@/shared/utils/new-id";

interface WriteProps {
  /** "Answer Kwame", "Write back" */
  label: string;
  /** The id is the same for every try at one message, so that it can't arrive twice. */
  onSend: (id: string, text: string) => Promise<unknown>;
}

/** Under a talk about a request. Give it the request as its key, so that a draft stays with it. */
export function Write({ label, onSend }: WriteProps) {
  const [text, setText] = useState("");
  const [nextId, setNextId] = useState(newId);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setIsSending(true);
    setError(null);
    try {
      await onSend(nextId, text.trim());
      setText("");
      setNextId(newId());
    } catch (failure) {
      setError(`Not sent. ${toAppError(failure).message}`);
    } finally {
      setIsSending(false);
    }
  };
  return (
    <View className="gap-1.5">
      {error ? (
        <Text kind="help" tone="red" role="alert" className="pl-1">
          {error}
        </Text>
      ) : null}
      <MessageField label={label} value={text} onChange={setText} onSend={send} isReady={!!text.trim() && !isSending} maxLength={2000} />
    </View>
  );
}
