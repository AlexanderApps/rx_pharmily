import type { Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";
import { AuthFrame } from "./auth-frame";
import { PASSWORD_LENGTH, resetPassword, sendResetCode, stopResetting } from "./session-store";

const WAIT_SECONDS = 60;
const SIGN_IN = "/sign-in" as Href;

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [isSent, setIsSent] = useState(false);

  // Leaving after the code was accepted: they are signed in, so let them into the app.
  useEffect(() => stopResetting, []);

  const send = async () => {
    if (!email.trim()) return setError("Enter your email.");
    const message = await sendResetCode(email);
    setError(message ?? undefined);
    if (!message) setIsSent(true);
  };

  if (isSent) return <NewPassword email={email.trim()} onBack={() => setIsSent(false)} />;
  return (
    <AuthFrame
      title="Forgot password"
      back={SIGN_IN}
      note="We email you a code to choose a new one."
      action={{ label: "Send code", busyLabel: "Sending code", onPress: send }}
    >
      <TextField
        label="Email"
        value={email}
        onChange={setEmail}
        error={error}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={() => void send()}
      />
    </AuthFrame>
  );
}

function NewPassword({ email, onBack }: { email: string; onBack: () => void }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ code?: string; password?: string }>({});
  const passwordField = useRef<TextInput>(null);

  const save = async () => {
    const wrong = {
      code: code.length < 6 ? "Enter the code from the email." : undefined,
      password: password.length < PASSWORD_LENGTH ? `Use at least ${PASSWORD_LENGTH} characters.` : undefined,
    };
    setErrors(wrong);
    if (wrong.code || wrong.password) return;
    const message = await resetPassword(email, code, password);
    if (!message) toast.success("New password saved");
    else setErrors(/code/i.test(message) ? { code: message } : { password: message });
  };

  return (
    <AuthFrame
      title="New password"
      back={SIGN_IN}
      onBack={onBack}
      note={`If ${email} has an account, a code is on its way. It works for one hour.`}
      action={{ label: "Save and sign in", busyLabel: "Saving", onPress: save }}
      after={<SendAgain email={email} />}
    >
      <TextField
        label="Code"
        value={code}
        onChange={(text) => setCode(text.replace(/\D/g, ""))}
        error={errors.code}
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={10}
        returnKeyType="next"
        onSubmitEditing={() => passwordField.current?.focus()}
        autoFocus
      />
      <TextField
        ref={passwordField}
        label="New password"
        help={`At least ${PASSWORD_LENGTH} characters`}
        value={password}
        onChange={setPassword}
        error={errors.password}
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={() => void save()}
        isSecret
      />
    </AuthFrame>
  );
}

/** The server sends one email a minute, so the button waits for that long. */
function SendAgain({ email }: { email: string }) {
  const [left, setLeft] = useState(WAIT_SECONDS);
  const isWaiting = left > 0;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => setLeft((seconds) => seconds - 1), 1000);
    return () => clearInterval(timer);
  }, [isWaiting]);

  const send = async () => {
    const message = await sendResetCode(email);
    if (message) return toast.error(message);
    toast.success("Code sent again");
    setLeft(WAIT_SECONDS);
  };
  return (
    <View className="items-center">
      <Button
        kind="plain"
        label={isWaiting ? `Send again in ${left} s` : "Send again"}
        isDisabled={isWaiting}
        onPress={send}
      />
    </View>
  );
}
