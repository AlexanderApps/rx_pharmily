import { useId, useRef, useState } from "react";
import type { View } from "react-native";
import { DropPanel } from "./drop-panel";
import { Field, type FieldText } from "./field";
import { FieldTrigger } from "./field-trigger";
import { OptionList, optionId, type Option } from "./options";
import type { WebKey } from "./web-props";

interface SelectFieldProps<T extends string> extends FieldText {
  value: T | null;
  options: Option<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  isLocked?: boolean;
  /** The label stands in the field, before the value, for one in a row of tools. */
  isLabelInside?: boolean;
}

/** Pick one from a short list, such as a unit. For a long list use SearchPicker. */
export function SelectField<T extends string>({
  value,
  options,
  onChange,
  placeholder = "Choose",
  isLocked,
  isLabelInside = false,
  ...text
}: SelectFieldProps<T>) {
  const id = useId();
  const messageId = `${id}-message`;
  const anchor = useRef<View>(null);
  const enter = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const open = () => {
    setActive(options.findIndex((option) => option.value === value));
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const choose = (option: Option<T> | undefined) => {
    if (option) onChange(option.value);
    close();
  };

  // On a PC the cursor stays in the field and these keys work the list.
  const onKey = (event: WebKey) => {
    const { key } = event;
    if (key === "Enter") {
      // The press itself follows when the key is let go. See onPress.
      enter.current = true;
      return;
    }
    if (key === "Tab") return close();
    if (key === " " || key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
      event.preventDefault();
      if (!isOpen) return open();
      if (key === " ") return choose(options[active]);
      const last = options.length - 1;
      setActive(
        key === "Home" ? 0 : key === "End" ? last : key === "ArrowDown" ? Math.min(active + 1, last) : Math.max(active - 1, 0),
      );
      return;
    }
    if (key.length !== 1) return;
    // A letter jumps to the next row that starts with it.
    const starts = (option: Option<T>) => option.label.toLowerCase().startsWith(key.toLowerCase());
    const next = options.findIndex((option, index) => index > active && starts(option));
    const found = next >= 0 ? next : options.findIndex(starts);
    if (found < 0) return;
    if (!isOpen) setIsOpen(true);
    setActive(found);
  };

  const onPress = () => {
    const byKey = enter.current;
    enter.current = false;
    if (!isOpen) open();
    else if (byKey && active >= 0) choose(options[active]);
    else close();
  };

  return (
    <Field {...text} isLabelHidden={isLabelInside || text.isLabelHidden} messageId={messageId}>
      <FieldTrigger
        ref={anchor}
        label={text.label}
        lead={isLabelInside ? text.label : undefined}
        value={options.find((option) => option.value === value)?.label ?? ""}
        placeholder={placeholder}
        icon={isOpen ? "chevron-up" : "chevron-down"}
        hint={text.error || text.help}
        hasError={!!text.error}
        isLocked={isLocked}
        isOpen={isOpen}
        panel="listbox"
        panelId={id}
        activeId={active >= 0 ? optionId(id, active) : undefined}
        messageId={text.error || text.help ? messageId : undefined}
        onPress={onPress}
        onKey={onKey}
      />
      <DropPanel title={text.label} isOpen={isOpen} onClose={close} anchor={anchor} id={`${id}-panel`}>
        <OptionList id={id} label={text.label} options={options} value={value} active={active} onChoose={choose} />
      </DropPanel>
    </Field>
  );
}
