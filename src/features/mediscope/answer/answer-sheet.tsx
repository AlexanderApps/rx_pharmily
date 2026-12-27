import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import type { Answer, SearchRecord } from "../api";
import { AnswerFields } from "./answer-fields";
import { useAnswer } from "./use-answer";

interface AnswerSheetProps {
  search: SearchRecord;
  sent?: Answer;
  onClose: () => void;
}

/** "I have this" on a PC, over the search it is for. A phone has a page for it. */
export function AnswerSheet({ search, sent, onClose }: AnswerSheetProps) {
  const form = useAnswer(search, sent);
  const send = async () => {
    if (await form.send()) onClose();
  };
  return (
    <Sheet
      title={form.isNew ? "I have this" : "Change your answer"}
      note={`${search.product}, for ${search.facilityName}`}
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" label="Cancel" onPress={onClose} />
          <Button label={form.isNew ? "Send answer" : "Save changes"} busyLabel={form.isNew ? "Sending" : "Saving"} onPress={send} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <AnswerFields form={form} />
      </View>
    </Sheet>
  );
}
