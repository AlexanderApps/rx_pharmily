import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { changePassword, PASSWORD_LENGTH, signOutOthers } from "@/features/auth/session-store";
import { SettingsPage } from "@/features/settings/settings-page";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { FormSection } from "@/shared/layout/form-page";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { DeleteAccountSheet } from "./delete-account-sheet";

export function SecurityScreen() {
  const { id: userId } = useMe();
  const [isDeleting, setIsDeleting] = useState(false);

  const signOutTheOthers = async () => {
    const isSure = await confirm({
      title: "Sign out your other devices?",
      message: "They need your password to get back in. You stay signed in here.",
      confirmLabel: "Sign them out",
    });
    if (!isSure) return;
    const problem = await signOutOthers(userId);
    if (problem) return toast.error(`It didn't finish. Try again. ${problem}`);
    // A device keeps its pass until it runs out.
    toast.success("Your other devices are signed out within the hour");
  };

  return (
    <SettingsPage at="security" title="Security" note="Your password and where you are signed in.">
      <View className="gap-6 web:md:max-w-[640px] web:md:gap-4">
        <ChangePassword />
        <Choice
          heading="Other devices"
          title="Sign out the others"
          text="Everywhere except here. Use this if you lost a phone."
          button="Sign out the others"
          onPress={signOutTheOthers}
        />
        <Choice
          heading="Your account"
          title="Delete my account"
          text="Your name and contact details go. Quotes and awards stay with the facility."
          button="Delete account"
          isDanger
          onPress={() => setIsDeleting(true)}
        />
      </View>
      <DeleteAccountSheet isOpen={isDeleting} onClose={() => setIsDeleting(false)} />
    </SettingsPage>
  );
}

function ChangePassword() {
  const { email } = useMe();
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<{ now?: string; next?: string }>({});

  const save = async () => {
    const problems = {
      now: now ? undefined : "Type the password you have now.",
      next: next.length >= PASSWORD_LENGTH ? undefined : `Use at least ${PASSWORD_LENGTH} characters.`,
    };
    setErrors(problems);
    if (problems.now || problems.next) return;
    const refusal = await changePassword(email, now, next);
    if (refusal) return setErrors({ [refusal.field]: refusal.message });
    setNow("");
    setNext("");
    toast.success("Your password is changed");
  };

  return (
    <FormSection title="Change your password">
      <View className="gap-3.5 web:md:max-w-[360px]">
        <TextField
          label="Your password now"
          value={now}
          onChange={(value) => {
            setNow(value);
            setErrors({});
          }}
          error={errors.now}
          isSecret
          autoComplete="current-password"
          autoCapitalize="none"
        />
        <TextField
          label="New password"
          value={next}
          onChange={(value) => {
            setNext(value);
            setErrors({});
          }}
          error={errors.next}
          help={`At least ${PASSWORD_LENGTH} characters`}
          isSecret
          autoComplete="new-password"
          autoCapitalize="none"
          onSubmitEditing={() => void save()}
        />
        <View className="web:md:flex-row">
          <Button label="Change password" busyLabel="Changing" isWide="phone" onPress={save} />
        </View>
      </View>
    </FormSection>
  );
}

interface ChoiceProps {
  /** Above the card on a phone. */
  heading: string;
  title: string;
  text: string;
  button: string;
  isDanger?: boolean;
  onPress: () => void;
}

/** The whole card can be tapped on a phone. A PC has a button at its end. */
function Choice({ heading, title, text, button, isDanger = false, onPress }: ChoiceProps) {
  const words = (name: string, isRed: boolean) => (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text kind="strong" tone={isRed ? "red" : "text"}>
        {name}
      </Text>
      <Text kind="help" tone="faint">
        {text}
      </Text>
    </View>
  );
  return (
    <>
      <OnPhone>
        <View className="gap-2">
          <Text kind="label" tone="quiet" role="heading">
            {heading}
          </Text>
          <Card onPress={onPress} label={title} className="flex-row items-center gap-3 p-3.5">
            {words(title, isDanger)}
            <Icon name="chevron-right" size={20} tone="faint" />
          </Card>
        </View>
      </OnPhone>
      <OnLarge>
        <View className="flex-row items-center gap-4 rounded-xl border border-line bg-surface p-[18px]">
          {words(isDanger ? title : heading, false)}
          <Button kind={isDanger ? "danger" : "outline"} label={button} onPress={onPress} />
        </View>
      </OnLarge>
    </>
  );
}
