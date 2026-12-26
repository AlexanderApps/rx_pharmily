import { useId, useState } from "react";
import { Pressable, TextInput } from "react-native";
import { Field, FieldBox, INPUT_CLASS, type FieldText } from "./field";
import { Icon } from "./icon";
import { webProps } from "./web-props";

interface NumberFieldProps extends FieldText {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Whole numbers, such as boxes. Type it, or use the buttons for a small change. */
export function NumberField({ value, onChange, min = 0, max = 999_999, ...text }: NumberFieldProps) {
  const messageId = useId();
  const [isFocused, setIsFocused] = useState(false);
  // What is being typed. It may be empty for a moment, which a number can't be.
  const [draft, setDraft] = useState<string | null>(null);

  const change = (next: number) => {
    setDraft(null);
    onChange(clamp(next, min, max));
  };

  return (
    <Field {...text} messageId={messageId}>
      <FieldBox isFocused={isFocused} hasError={!!text.error} className="items-center !px-1">
        <StepButton icon="minus" label="One fewer" isDisabled={value <= min} onPress={() => change(value - 1)} />
        <TextInput
          value={draft ?? String(value)}
          onChangeText={(typed) => {
            const digits = typed.replace(/\D/g, "");
            setDraft(digits);
            if (digits) onChange(clamp(Number(digits), min, max));
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            setDraft(null);
          }}
          selectTextOnFocus
          keyboardType="number-pad"
          inputMode="numeric"
          aria-label={text.label}
          accessibilityHint={text.error || text.help}
          className={`${INPUT_CLASS} text-center font-semibold tabular-nums`}
          {...webProps({
            "aria-describedby": text.error || text.help ? messageId : undefined,
            "aria-invalid": text.error ? true : undefined,
            onKeyPress: (event) => {
              const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
              if (!step) return;
              event.preventDefault();
              change(value + step);
            },
          })}
        />
        <StepButton icon="plus" label="One more" isDisabled={value >= max} onPress={() => change(value + 1)} />
      </FieldBox>
    </Field>
  );
}

interface StepButtonProps {
  icon: "minus" | "plus";
  label: string;
  isDisabled: boolean;
  onPress: () => void;
}

function StepButton({ icon, label, isDisabled, onPress }: StepButtonProps) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      disabled={isDisabled}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-lg hover:bg-sunken active:bg-press web:md:h-[30px] web:md:w-[30px] web:md:rounded-md"
    >
      <Icon name={icon} size={18} tone={isDisabled ? "strong" : "quiet"} />
    </Pressable>
  );
}
