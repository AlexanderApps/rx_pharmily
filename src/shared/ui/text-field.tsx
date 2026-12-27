import { useId, useRef, useState, type Ref } from "react";
import { Pressable, TextInput, type TextInputProps } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { Field, FieldBox, FieldValue, INPUT_CLASS, type FieldText } from "./field";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { useLateFocus } from "./use-late-focus";
import { webProps } from "./web-props";

type Passed = Pick<
  TextInputProps,
  | "autoCapitalize"
  | "autoComplete"
  | "autoFocus"
  | "keyboardType"
  | "inputMode"
  | "maxLength"
  | "onBlur"
  | "onSubmitEditing"
  | "placeholder"
  | "returnKeyType"
>;

export interface TextFieldProps extends FieldText, Passed {
  value: string;
  onChange: (value: string) => void;
  icon?: IconName;
  /** A short word before the text, such as "GHS". */
  prefix?: string;
  /** Can be read but not changed. Use the help text to say why. */
  isLocked?: boolean;
  /** More than one line. With maxLength it also counts the characters. */
  isLong?: boolean;
  /** Starts with room for two lines, for something few people fill in. */
  isLow?: boolean;
  /** Starts with room for a whole letter. */
  isTall?: boolean;
  /** Hides the text, with a button to show it. */
  isSecret?: boolean;
  ref?: Ref<TextInput>;
}

export function TextField({
  label,
  isLabelHidden,
  help,
  error,
  isOptional,
  value,
  onChange,
  icon,
  prefix,
  isLocked = false,
  isLong = false,
  isLow = false,
  isTall = false,
  isSecret = false,
  onBlur,
  ref,
  ...input
}: TextFieldProps) {
  const { colors } = useTheme();
  const messageId = useId();
  const own = useRef<TextInput>(null);
  useLateFocus(own, input.autoFocus);
  const [isFocused, setIsFocused] = useState(false);
  const [isShown, setIsShown] = useState(false);

  return (
    <Field
      {...{ label, isLabelHidden, help, error, isOptional, messageId }}
      count={isLong && input.maxLength ? `${value.length} of ${input.maxLength}` : undefined}
    >
      <FieldBox
        isFocused={isFocused}
        hasError={!!error}
        isLocked={isLocked}
        className={isLong ? "items-start py-2.5" : "items-center"}
      >
        {icon ? <Icon name={icon} size={18} tone="faint" /> : null}
        {prefix ? (
          // Tapping the unit starts typing, as tapping anywhere in the field should.
          <Pressable onPress={() => own.current?.focus()} accessible={false} tabIndex={-1}>
            <Text tone="faint">{prefix}</Text>
          </Pressable>
        ) : null}
        {isLocked ? (
          <>
            <FieldValue value={value} />
            <Icon name="lock-outline" size={18} tone="faint" />
          </>
        ) : (
          <TextInput
            {...input}
            ref={(node) => {
              own.current = node;
              if (typeof ref === "function") ref(node);
              else if (ref) ref.current = node;
            }}
            value={value}
            onChangeText={onChange}
            onFocus={() => setIsFocused(true)}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            multiline={isLong}
            secureTextEntry={isSecret && !isShown}
            placeholderTextColor={colors.faint}
            selectionColor={colors.primary}
            aria-label={prefix ? `${label}, ${prefix}` : label}
            accessibilityHint={error || help}
            className={isLong ? `${INPUT_CLASS} ${isLow ? "min-h-[44px]" : isTall ? "min-h-[320px]" : "min-h-[110px]"} leading-5` : INPUT_CLASS}
            style={isLong ? { textAlignVertical: "top" } : undefined}
            {...webProps({
              "aria-describedby": error || help ? messageId : undefined,
              "aria-invalid": error ? true : undefined,
              "aria-required": isOptional ? undefined : true,
            })}
          />
        )}
        {isSecret ? (
          <Pressable
            role="button"
            aria-label={isShown ? "Hide password" : "Show password"}
            onPress={() => setIsShown(!isShown)}
            hitSlop={10}
            className="rounded-md p-1 hover:bg-sunken"
          >
            <Icon name={isShown ? "eye-off-outline" : "eye-outline"} size={20} />
          </Pressable>
        ) : null}
      </FieldBox>
    </Field>
  );
}
