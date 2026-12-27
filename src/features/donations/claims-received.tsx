import { useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { askedText } from "@/shared/utils/amount";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { approveClaim, declineClaim, donationKeys, isAvailable, LeftNotSaved, NotEnough, type Claim, type Donation } from "./api";

const isPending = (claim: Claim) => claim.status === "pending";

/** Who asked for what, for the people who give it. The ones that wait come first. */
export function ClaimsReceived({ donation, claims }: { donation: Donation; claims: Claim[] }) {
  const waiting = claims.filter(isPending).length;
  // Oldest first among those that wait: they asked first.
  const shown = [...claims.filter(isPending).reverse(), ...claims.filter((claim) => !isPending(claim))];
  return (
    <View className="gap-2.5">
      <Text kind="strong" role="heading" aria-level={3}>
        {waiting ? `Claims (${waiting} waiting)` : `Claims (${claims.length})`}
      </Text>
      {shown.length ? (
        shown.map((claim) => <ReceivedClaim key={claim.id} claim={claim} donation={donation} />)
      ) : (
        <Text tone="faint">Nobody asked for any yet. You get a notification when someone does.</Text>
      )}
    </View>
  );
}

function ReceivedClaim({ claim, donation }: { claim: Claim; donation: Donation }) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: donationKeys.all });
  const isShort = claim.items.some(({ itemId, quantity }) => {
    const item = donation.items.find((one) => one.id === itemId);
    return !item || !isAvailable(item) || item.quantity < quantity;
  });

  const answer = async (save: () => Promise<void>, done: string) => {
    try {
      await save();
      toast.success(done);
    } catch (error) {
      toast.error(
        error instanceof LeftNotSaved
          ? "Approved, but what is left wasn't updated. Edit the donation to put that right."
          : error instanceof NotEnough
            ? `Not approved. There isn't that much ${error.product} left.`
            : toAppError(error).message,
      );
    }
    await refresh();
  };
  const approve = async () => {
    const isSure = await confirm({
      title: `Approve ${claim.facilityName}?`,
      message: `${claim.items.map((item) => `${askedText(item.quantity, item.unit)} of ${item.product}`).join(", ")} will be taken off what is left. They get a notification.`,
      confirmLabel: "Approve",
    });
    if (isSure) await answer(() => approveClaim(claim), "Claim approved");
  };
  const decline = async () => {
    const isSure = await confirm({
      title: `Decline ${claim.facilityName}?`,
      message: "They get a notification, and can ask again.",
      confirmLabel: "Decline",
      cancelLabel: "Not now",
      destructive: true,
    });
    if (isSure) await answer(() => declineClaim(claim.id), "Claim declined");
  };

  return (
    <View
      role="group"
      aria-label={`Claim of ${claim.facilityName}`}
      className="gap-1.5 rounded-2xl border border-line bg-card p-3.5 web:md:rounded-xl web:md:p-3"
    >
      <View className="flex-row items-start gap-2">
        <Text kind="strong" className="mr-auto shrink">
          {claim.facilityName}
        </Text>
        <StatusTag of="request" value={claim.status} />
      </View>
      <Text kind="help" tone="faint">
        {[claim.facilityLocation, timeAgoInText(claim.createdAt)].filter(Boolean).join(" · ")}
      </Text>
      <AskedFor items={claim.items} />
      {claim.note ? <Text tone="quiet">{claim.note}</Text> : null}
      {isPending(claim) ? (
        <>
          {!claim.items.length ? (
            <Text kind="help" tone="amber">
              They haven&apos;t said what they need yet.
            </Text>
          ) : isShort ? (
            <Text kind="help" tone="amber">
              There isn&apos;t enough left for this.
            </Text>
          ) : null}
          <View className="flex-row gap-2 pt-1">
            <Button kind="danger" isWide label="Decline" busyLabel="Saving" onPress={decline} />
            <Button isWide label="Approve" busyLabel="Saving" isDisabled={isShort || !claim.items.length} onPress={approve} />
          </View>
        </>
      ) : null}
    </View>
  );
}

export function AskedFor({ items }: { items: Claim["items"] }) {
  return items.map((item) => (
    <View key={item.id} className="flex-row gap-3">
      <Text kind="help" tone="quiet" className="mr-auto shrink">
        {item.product}
      </Text>
      <Text kind="help" className="shrink-0 font-semibold tabular-nums">
        {askedText(item.quantity, item.unit)}
      </Text>
    </View>
  ));
}
