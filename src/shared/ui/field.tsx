import type { ReactNode } from "react";
import { Platform, View } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { Icon } from "./icon";
import { Text } from "./text";
import { webProps } from "./web-props";

/** What every kind of field can say around itself. */
export interface FieldText {
  label: string;
  /** For a field whose purpose is plain without it, such as a search. Still read out. */
  isLabelHidden?: boolean;
  help?: string;
  /** Say how to put it right: "Choose a date after today". Replaces the help. */
  error?: string | null;
  isOptional?: boolean;
}

interface FieldProps extends FieldText {
  /** Links the message to the input for screen readers. */
  messageId: string;
  /** Sits at the right end of the message line, such as "68 of 500". */
  count?: string;
  children: ReactNode;
}

/** The label on top and the help or error underneath. */
export function Field({ label, isLabelHidden, help, error, isOptional, messageId, count, children }: FieldProps) {
  const message = error || help;
  return (
    <View className="min-w-0 gap-1.5">
      {isLabelHidden ? null : (
        <Text kind="label" tone="quiet">
          {label}
          {isOptional ? (
            <Text kind="label" tone="faint" className="font-normal">
              {" "}
              (optional)
            </Text>
          ) : null}
        </Text>
      )}
      {children}
      {message || count ? (
        <View className="flex-row items-start gap-1.5">
          {error ? (
            <View className="pt-px">
              <Icon name="alert-circle-outline" size={16} tone="red" />
            </View>
          ) : null}
          <Text kind="help"
            nativeID={messageId}
            role={error ? "alert" : undefined}
            tone={error ? "red" : "faint"}
            className="flex-1"
          >
            {message}
          </Text>
          {count ? (
            <Text kind="help" tone="faint" className="tabular-nums">
              {count}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

interface FieldBoxProps {
  isFocused: boolean;
  hasError?: boolean;
  isLocked?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * The box around an input, its icon and its unit. The focus ring goes around all of it:
 * on the web from [data-field] in web-css.ts, on phones from here.
 */
export function FieldBox({ isFocused, hasError, isLocked, className = "items-center", children }: FieldBoxProps) {
  const { colors } = useTheme();
  const ring = Platform.OS !== "web" && isFocused ? { boxShadow: `0 0 0 3px ${colors.primary}33` } : undefined;
  const line = isLocked ? "border-line" : hasError ? "border-red" : isFocused ? "border-primary" : "border-strong";
  return (
    <View
      style={ring}
      className={`min-h-12 min-w-0 flex-row gap-2 rounded-xl border px-3 web:md:min-h-[38px] web:md:rounded-lg ${line} ${isLocked ? "bg-sunken" : "bg-page web:md:bg-surface"} ${className}`}
      {...webProps({ dataSet: isLocked ? {} : { field: "" } })}
    >
      {children}
    </View>
  );
}

/** Text inside a field that isn't typed: a chosen date, a unit, a locked value. */
export function FieldValue({ value, placeholder }: { value: string; placeholder?: string }) {
  return (
    <Text kind="bare"
      tone={value ? "text" : "faint"}
      numberOfLines={1}
      className="min-w-0 flex-1 text-[16px] web:md:text-body-pc leading-5 web:md:text-[14px]"
    >
      {value || placeholder}
    </Text>
  );
}

/** Shared by everything you type into. Below 16px a phone's browser zooms in on tap. */
export const INPUT_CLASS =
  "min-w-0 flex-1 self-stretch p-0 text-[16px] text-text web:font-sans web:outline-none web:md:text-[14px]";
