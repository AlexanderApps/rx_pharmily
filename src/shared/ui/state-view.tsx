import { View } from "react-native";
import type { AppError, ErrorKind } from "@/lib/app-error";
import { Button, type ButtonProps } from "./button";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

const CIRCLES = {
  blue: { box: "bg-tint", ink: "onTint" },
  grey: { box: "bg-sunken", ink: "quiet" },
  amber: { box: "bg-amberTint", ink: "amber" },
  red: { box: "bg-redTint", ink: "red" },
} as const;

export interface StateViewProps {
  icon: IconName;
  /** Blue for a first step, grey for nothing to show, amber for held back, red for failed. */
  tone?: keyof typeof CIRCLES;
  title: string;
  /** The reason, in plain words. */
  text?: string;
  /** The way forward. */
  action?: Pick<ButtonProps, "label" | "onPress" | "kind" | "icon">;
}

/** What people see when there is nothing to show: what it means, and what to do next. */
export function StateView({ icon, tone = "grey", title, text, action }: StateViewProps) {
  const { box, ink } = CIRCLES[tone];
  return (
    <View className="grow items-center justify-center gap-4 px-6 py-10">
      <View className={`h-[52px] w-[52px] items-center justify-center rounded-full ${box}`}>
        <Icon name={icon} size={26} tone={ink} />
      </View>
      <View className="max-w-[320px] items-center gap-1">
        <Text kind="section" role="heading" className="text-center">
          {title}
        </Text>
        {text ? (
          <Text tone="quiet" className="text-center">
            {text}
          </Text>
        ) : null}
      </View>
      {action ? <Button {...action} /> : null}
    </View>
  );
}

const ERRORS: Record<ErrorKind, Pick<StateViewProps, "icon" | "tone" | "title">> = {
  offline: { icon: "wifi-off", tone: "grey", title: "You're offline" },
  "signed-out": { icon: "logout", tone: "amber", title: "You've been signed out" },
  "not-allowed": { icon: "lock-outline", tone: "amber", title: "You don't have access" },
  "not-found": { icon: "file-search-outline", tone: "grey", title: "This isn't here any more" },
  other: { icon: "alert-circle-outline", tone: "red", title: "This didn't load" },
};

const ERROR_TEXT: Partial<Record<ErrorKind, string>> = {
  offline: "Check your connection and try again.",
  "signed-out": "Sign in to continue.",
  "not-allowed": "It may be for verified professionals, or for members of the facility.",
  "not-found": "It was deleted, or it was never shared with you.",
  other: "Something went wrong on the way. Nothing you've saved is lost.",
};

/** A load that failed. Trying again is only offered when it could help. */
export function ErrorView({ error, onRetry }: { error: AppError; onRetry?: () => void }) {
  const canRetry = onRetry && (error.kind === "offline" || error.kind === "other");
  return (
    <StateView
      {...ERRORS[error.kind]}
      text={ERROR_TEXT[error.kind]}
      action={canRetry ? { label: "Try again", onPress: onRetry } : undefined}
    />
  );
}
