import { useState } from "react";
import { View } from "react-native";
import type { Owner } from "@/lib/private-files";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { TextField } from "@/shared/ui/text-field";
import { checkPhoneCode, sendPhoneCode } from "./phone-code";

interface PhoneCodeSheetProps {
  owner: Owner;
  phone: string;
  /** The facility or organization it belongs to. Their own when left out. */
  whose?: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirmed: () => Promise<unknown>;
}

/** Proves that a number is theirs, with a code sent to it. */
export function PhoneCodeSheet(props: PhoneCodeSheetProps) {
  // Starts over each time it opens.
  return props.isOpen ? <Steps {...props} /> : null;
}

function Steps({ owner, phone, whose, onClose, onConfirmed }: PhoneCodeSheetProps) {
  const [isSent, setIsSent] = useState(false);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    const failure = await sendPhoneCode(owner);
    if (failure) return toast.error(failure);
    setIsSent(true);
    setProblem(null);
    toast.success(`A code is on its way to ${phone}`);
  };
  const check = async () => {
    if (code.length < 4) return setProblem("Type the code from the message.");
    const failure = await checkPhoneCode(owner, code);
    if (failure) return setProblem(failure);
    await onConfirmed();
    onClose();
    toast.success("The number is confirmed");
  };

  return (
    <Sheet
      title={whose ? "Confirm the number" : "Confirm your number"}
      note={isSent ? `Type the code we sent to ${phone}.` : `We send a code to ${phone}, to be sure that it's ${whose ? `${whose}'s` : "yours"}.`}
      isOpen
      onClose={onClose}
      footer={
        isSent ? (
          <>
            <Button kind="outline" isWide="phone" label="Send again" busyLabel="Sending" onPress={send} />
            <Button isWide="phone" label="Confirm" busyLabel="Checking" onPress={check} />
          </>
        ) : (
          <>
            <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
            <Button isWide="phone" label="Send the code" busyLabel="Sending" onPress={send} />
          </>
        )
      }
    >
      {isSent ? (
        <View className="px-5 pb-1 pt-2">
          <TextField
            label="Code"
            value={code}
            onChange={(text) => {
              setCode(text.replace(/\D/g, ""));
              setProblem(null);
            }}
            error={problem}
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            onSubmitEditing={() => void check()}
          />
        </View>
      ) : null}
    </Sheet>
  );
}
