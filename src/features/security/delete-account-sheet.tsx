import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { forgetSession } from "@/features/auth/session-store";
import { placeHref } from "@/features/facilities/place-href";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Icon, type IconName } from "@/shared/ui/icon";
import { Sheet } from "@/shared/ui/sheet";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { deleteMyAccount, useClosing, type Closing, type ClosingPlace } from "./api";

const namesOf = (places: ClosingPlace[]) => {
  const names = places.map((place) => place.name);
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};

/** Says what goes and what stays, and asks for the password. */
export function DeleteAccountSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { data: closing, error, refetch } = useClosing(isOpen);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string>();
  const first = closing?.handOver[0];
  const isBlocked = !!closing && (closing.isStaff || !!first);

  const close = () => {
    setPassword("");
    setMessage(undefined);
    onClose();
  };
  const remove = async () => {
    if (!password) return setMessage("Type your password first.");
    setMessage(undefined);
    const refusal = await deleteMyAccount(password);
    if (!refusal) {
      close();
      await forgetSession();
      return toast.success("Your account is deleted");
    }
    if (refusal === "wrong_password") return setMessage("That isn't your password.");
    // Something changed since it was opened, and the sheet says what.
    if (refusal === "hand_over_first" || refusal === "is_staff") return void refetch();
    if (refusal === "signed_out") return toast.error("Sign in again first, then delete your account.");
    toast.error(refusal === "offline" ? "Your account is still there. Check your connection and try again." : "It didn't finish. Please try again.");
  };

  return (
    <Sheet
      title="Delete your account?"
      isOpen={isOpen}
      onClose={close}
      footer={
        !closing ? undefined : isBlocked ? (
          <>
            <Button kind="outline" isWide="phone" label="Close" onPress={close} />
            {first && !closing.isStaff ? (
              <Button
                isWide="phone"
                label={`Open ${first.kind === "facility" ? "the facility" : "the organization"}`}
                onPress={() => {
                  close();
                  router.push(placeHref(first.kind, first.id));
                }}
              />
            ) : null}
          </>
        ) : (
          <>
            <Button kind="outline" isWide="phone" label="Keep it" onPress={close} />
            <Button kind="delete" isWide="phone" label="Delete account" busyLabel="Deleting" onPress={remove} />
          </>
        )
      }
    >
      {!closing ? (
        error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RowsSkeleton count={3} />
      ) : (
        <View className="gap-4 px-5 pb-1 pt-1">
          {isBlocked ? (
            <Blocked closing={closing} />
          ) : (
            <>
              <WhatHappens closing={closing} />
              <TextField
                label="Your password"
                value={password}
                onChange={(next) => {
                  setPassword(next);
                  setMessage(undefined);
                }}
                error={message}
                isSecret
                autoComplete="current-password"
                autoCapitalize="none"
                onSubmitEditing={() => void remove()}
              />
            </>
          )}
        </View>
      )}
    </Sheet>
  );
}

function Blocked({ closing }: { closing: Closing }) {
  if (closing.isStaff) {
    return (
      <Banner tone="amber" icon="shield-account-outline" title="You are an admin." text="Another admin has to take that role away first." isTall />
    );
  }
  const isOne = closing.handOver.length === 1;
  return (
    <>
      <Banner
        tone="amber"
        icon="account-group-outline"
        title="Others still work there"
        text={`You run ${namesOf(closing.handOver)}, and ${isOne ? "it needs" : "they need"} someone to go on.`}
        isTall
      />
      <Text tone="quiet">
        Whoever takes over asks for it on the page of the {isOne ? closing.handOver[0].kind : "facility or organization"}, and an admin
        approves it. After that you can delete your account.
      </Text>
    </>
  );
}

function WhatHappens({ closing: { closes, ads } }: { closing: Closing }) {
  return (
    <View className="gap-2.5">
      <Line icon="close-circle-outline" text="Your name, photo, phone, email, licence and documents are removed." />
      <Line icon="close-circle-outline" text="So are your posts, comments, job applications, cover letters, vitals, and what you asked in RxLink and RxHelp." />
      {closes.length ? (
        <Line
          icon="close-circle-outline"
          text={`${namesOf(closes)} ${closes.length === 1 ? "closes" : "close"} too, because nobody else is there. Open requests and jobs are taken back.`}
        />
      ) : null}
      {ads ? <Line icon="close-circle-outline" text={`Your ${ads === 1 ? "ad stops" : `${ads} ads stop`}. What you paid isn't given back.`} /> : null}
      <Line
        icon="check-circle-outline"
        text="Quotes, awards, claims and messages stay with the people and facilities they were for, from “Deleted account”."
      />
      <Text kind="strong">This can&apos;t be undone.</Text>
    </View>
  );
}

function Line({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View className="flex-row gap-2.5">
      <Icon name={icon} size={20} tone={icon === "check-circle-outline" ? "green" : "red"} />
      <Text tone="quiet" className="min-w-0 flex-1">
        {text}
      </Text>
    </View>
  );
}
