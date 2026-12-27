import { View } from "react-native";
import { useAppSettings } from "@/features/auth/app-settings";
import { IconButton } from "@/shared/ui/icon-button";
import { Text } from "@/shared/ui/text";
import { COPY, copyText } from "@/shared/utils/copy-text";
import type { Payment } from "./api";
import { moneyText } from "./plans";

/** How to pay for an ad. The money goes outside the app, so the reference has to go with it. */
export function PayBox({ payment }: { payment: Payment }) {
  const { data } = useAppSettings();
  const amount = moneyText(payment.amount, payment.currency);
  return (
    <View className="rounded-2xl border border-amber px-3.5 pb-1 pt-3 web:md:rounded-xl">
      <Text kind="strong" role="heading" aria-level={3}>
        Pay {amount} to send it to review
      </Text>
      <Text kind="help" tone="quiet" className="pb-2 pt-0.5">
        Use mobile money and give the reference, so we know it is yours.
      </Text>
      <Line label="Send to" value={data?.adPayment.number ?? ""} canCopy />
      <Line label="Name" value={data?.adPayment.name ?? ""} />
      <Line label="Reference" value={payment.reference} canCopy />
      <Line label="Amount" value={amount} />
    </View>
  );
}

function Line({ label, value, canCopy = false }: { label: string; value: string; canCopy?: boolean }) {
  return (
    <View className="min-h-11 flex-row items-center gap-1 border-t border-line web:md:min-h-9">
      <Text tone="quiet" className="mr-auto">
        {label}
      </Text>
      <Text kind="strong" selectable className="shrink text-right tabular-nums">
        {value}
      </Text>
      {canCopy && value ? (
        <IconButton icon={COPY.icon} label={`${COPY.word} the ${label === "Send to" ? "number" : label.toLowerCase()}`} onPress={() => copyText(value)} />
      ) : null}
    </View>
  );
}
