import type { Href } from "expo-router";
import { useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { Banner } from "@/shared/ui/banner";
import { TickBox } from "@/shared/ui/checkbox";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { TextLink } from "@/shared/ui/text-link";
import { AuthFrame } from "./auth-frame";
import { MessageScreen } from "./message-screen";
import { PASSWORD_LENGTH, signUp } from "./session-store";

const SIGN_IN = "/sign-in" as Href;

interface Errors {
  fullName?: string;
  email?: string;
  password?: string;
  terms?: string;
}

export function SignUpScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hasAgreed, setHasAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailField = useRef<TextInput>(null);
  const passwordField = useRef<TextInput>(null);

  const submit = async () => {
    const wrong: Errors = {
      fullName: fullName.trim() ? undefined : "Enter your name.",
      email: email.trim() ? undefined : "Enter your email.",
      password: password.length < PASSWORD_LENGTH ? `Use at least ${PASSWORD_LENGTH} characters.` : undefined,
      terms: hasAgreed ? undefined : "Agree to the Terms and the Privacy Policy to continue.",
    };
    setErrors(wrong);
    if (Object.values(wrong).some(Boolean)) return;
    const { message, needsConfirmation } = await signUp({ fullName, email, password });
    if (message) setErrors(/email/i.test(message) ? { email: message } : { password: message });
    else if (needsConfirmation) setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <MessageScreen
        icon="email-check-outline"
        tone="blue"
        title="Check your email"
        text={`We sent a link to ${sentTo}. Open it, then come back and sign in.`}
        action={{ label: "Go to sign in", href: SIGN_IN }}
      />
    );
  }

  return (
    <AuthFrame
      title="Create account"
      back={SIGN_IN}
      note={
        <Text tone="quiet">
          Have an account? <TextLink label="Sign in" href={SIGN_IN} />
        </Text>
      }
      action={{ label: "Create account", busyLabel: "Creating account", onPress: submit }}
    >
      <TextField
        label="Full name"
        help="As it appears on your ID"
        value={fullName}
        onChange={setFullName}
        error={errors.fullName}
        autoComplete="name"
        autoCapitalize="words"
        returnKeyType="next"
        onSubmitEditing={() => emailField.current?.focus()}
      />
      <TextField
        ref={emailField}
        label="Email"
        value={email}
        onChange={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordField.current?.focus()}
      />
      <TextField
        ref={passwordField}
        label="Password"
        help={`At least ${PASSWORD_LENGTH} characters`}
        value={password}
        onChange={setPassword}
        error={errors.password}
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="done"
        isSecret
      />
      <Agree isChecked={hasAgreed} onChange={setHasAgreed} error={errors.terms} />
      <Banner
        tone="blue"
        icon="shield-check-outline"
        title="Verify later to unlock everything"
        text="You can look around straight away. Pharmacists and facilities send documents from their profile."
        isTall
      />
    </AuthFrame>
  );
}

/** The box ticks, and the two links open what is agreed to. */
export function Agree({ isChecked, onChange, error }: { isChecked: boolean; onChange: (isChecked: boolean) => void; error?: string }) {
  return (
    <View className="gap-1.5">
      <View className="flex-row items-center gap-2.5">
        <TickBox label="I agree to the Terms and the Privacy Policy" isChecked={isChecked} onChange={() => onChange(!isChecked)} />
        <Text className="shrink">
          I agree to the <TextLink label="Terms" href={"/terms" as Href} /> and the{" "}
          <TextLink label="Privacy Policy" href={"/privacy" as Href} />
        </Text>
      </View>
      {error ? (
        <Text kind="help" tone="red" role="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
