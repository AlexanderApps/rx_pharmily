import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { moneyText } from "@/features/ads/plans";
import { confirm } from "@/shared/hooks/use-confirm";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { DetailRows } from "@/shared/ui/detail-rows";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { formatAmount, parseAmount } from "@/shared/utils/format";
import { useAct } from "../use-act";
import { cancelPayment, markPaid, type PaymentItem } from "./api";

/** The money arrived, or it never will. */
export function PaidSheet({ payment, onClose }: { payment: PaymentItem; onClose: () => void }) {
  const { id, reference, person, what, ad, toPay, currency } = payment;
  const me = useMe();
  const isPhone = useLayout() === "phone";
  const act = useAct();
  const [typed, setTyped] = useState(() => formatAmount(toPay));
  const [isAsked, setIsAsked] = useState(false);
  const amount = parseAmount(typed);
  const isShort = !!amount && amount < toPay;

  const save = async () => {
    setIsAsked(true);
    if (!amount) return;
    if (await act(() => markPaid(id, amount, me.id), `${reference} is paid`)) onClose();
  };
  const cancel = async () => {
    onClose();
    const isSure = await confirm({
      title: `Cancel ${reference}?`,
      message: `The ad can’t go live any more. ${person} has to send a new one. You can’t undo this.`,
      confirmLabel: "Cancel the payment",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (isSure) await act(() => cancelPayment(id, me.id), `${reference} is cancelled`);
  };
  const cancelButton = <Button kind="danger" label="Cancel the payment" onPress={cancel} />;
  return (
    <Sheet
      title={`Mark ${reference} as paid`}
      isOpen
      onClose={onClose}
      footer={
        <>
          {isPhone ? null : <View className="mr-auto">{cancelButton}</View>}
          <Button kind="outline" isWide="phone" label="Not yet" onPress={onClose} />
          <Button isWide="phone" label="Mark as paid" busyLabel="Saving" onPress={save} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-1 pt-2">
        <DetailRows
          details={[
            { label: "From", value: person },
            { label: "For", value: what },
            ...(ad ? [{ label: "Ad", value: ad }] : []),
            { label: "To pay", value: moneyText(toPay, currency) },
          ]}
        />
        <TextField
          label="Amount that arrived"
          prefix={currency}
          value={typed}
          onChange={setTyped}
          keyboardType="decimal-pad"
          inputMode="decimal"
          error={isAsked && !amount ? "Type the amount that arrived." : undefined}
        />
        <Text kind="help" tone={isShort ? "amber" : "faint"}>
          {isShort
            ? `This is ${moneyText(Math.round((toPay - amount) * 100) / 100, currency)} less than they had to pay. Call them first.`
            : "The amount is kept with the payment."}
        </Text>
        {isPhone ? cancelButton : null}
      </View>
    </Sheet>
  );
}
