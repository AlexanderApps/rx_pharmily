import type { Href } from "expo-router";
import { useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { TextLink } from "@/shared/ui/text-link";
import { AuthFrame } from "./auth-frame";
import { signIn } from "./session-store";

/** After signing in, the sign-in pages send the person on to where they were going. */
export function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const passwordField = useRef<TextInput>(null);

  const submit = async () => {
    const missing = {
      email: email.trim() ? undefined : "Enter your email.",
      password: password ? undefined : "Enter your password.",
    };
    setErrors(missing);
    if (missing.email || missing.password) return;
    const message = await signIn(email, password);
    if (message) setErrors({ password: message });
  };

  return (
    <AuthFrame
      title="Sign in"
      note={
        <Text tone="quiet">
          New here? <TextLink label="Create an account" href={"/sign-up" as Href} />
        </Text>
      }
      action={{ label: "Sign in", busyLabel: "Signing in", onPress: submit }}
    >
      <TextField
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
      <View className="gap-2">
        <TextField
          ref={passwordField}
          label="Password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          autoCapitalize="none"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          isSecret
        />
        <View className="flex-row justify-end">
          <TextLink label="Forgot password?" href={"/forgot-password" as Href} />
        </View>
      </View>
    </AuthFrame>
  );
}
