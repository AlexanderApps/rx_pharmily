import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { TextField } from "@/shared/ui/text-field";
import { reportAd } from "./api";

/** `sheet` has to be on the page for `ask` to show anything. */
export function useReportSheet(adId: string | undefined): { ask: () => void; sheet: ReactNode } {
  const [isOpen, setIsOpen] = useState(false);
  return {
    ask: () => setIsOpen(true),
    sheet: isOpen && adId ? <ReportSheet adId={adId} onClose={() => setIsOpen(false)} /> : null,
  };
}

function ReportSheet({ adId, onClose }: { adId: string; onClose: () => void }) {
  const { id: userId } = useMe();
  const [reason, setReason] = useState("");
  const send = async () => {
    try {
      await reportAd(adId, userId, reason);
      onClose();
      toast.success("Reported. An admin will look at it.");
    } catch (error) {
      toast.error(`Not sent. ${toAppError(error).message}`);
    }
  };
  return (
    <Sheet
      title="Report this ad"
      note="An admin reads it. The advertiser isn't told who it was."
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label="Report" busyLabel="Sending" isDisabled={!reason.trim()} onPress={send} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <TextField
          label="What is wrong with it?"
          placeholder="It promises something that isn't true"
          value={reason}
          onChange={setReason}
          maxLength={500}
          isLong
          autoFocus
        />
      </View>
    </Sheet>
  );
}
