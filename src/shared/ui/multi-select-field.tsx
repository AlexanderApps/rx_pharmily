import { useId, useRef, useState } from "react";
import { View } from "react-native";
import { Checkbox } from "./checkbox";
import { DropPanel } from "./drop-panel";
import { Field, type FieldText } from "./field";
import { FieldTrigger } from "./field-trigger";

interface MultiSelectFieldProps extends FieldText {
  values: string[];
  options: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}

/** Pick one or more from a short list, such as categories. */
export function MultiSelectField({ values, options, onChange, placeholder = "Choose", ...text }: MultiSelectFieldProps) {
  const messageId = useId();
  const anchor = useRef<View>(null);
  const [isOpen, setIsOpen] = useState(false);
  // One that an admin has taken off the list since can still be unticked.
  const all = [...options, ...values.filter((value) => !options.includes(value))];

  return (
    <Field {...text} messageId={messageId}>
      <FieldTrigger
        ref={anchor}
        label={text.label}
        value={values.join(", ")}
        placeholder={placeholder}
        icon={isOpen ? "chevron-up" : "chevron-down"}
        hint={text.error || text.help}
        hasError={!!text.error}
        isOpen={isOpen}
        panel="dialog"
        messageId={text.error || text.help ? messageId : undefined}
        onPress={() => setIsOpen(!isOpen)}
      />
      <DropPanel title={text.label} isOpen={isOpen} onClose={() => setIsOpen(false)} anchor={anchor} minWidth={220} holdsFocus>
        <View role="group" aria-label={text.label} className="px-5 web:md:px-3 web:md:py-1.5">
          {all.map((option) => (
            <Checkbox
              key={option}
              label={option}
              isChecked={values.includes(option)}
              onChange={(isChecked) => onChange(isChecked ? [...values, option] : values.filter((one) => one !== option))}
            />
          ))}
        </View>
      </DropPanel>
    </Field>
  );
}
