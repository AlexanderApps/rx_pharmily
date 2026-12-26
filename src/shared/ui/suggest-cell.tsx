import { useId, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { CELL_BOX, stepInTable } from "./cell-keys";
import { DropPanel } from "./drop-panel";
import { FieldBox, INPUT_CLASS } from "./field";
import { OptionList, optionId, type Option } from "./options";
import { webProps } from "./web-props";

interface SuggestCellProps {
  /** The column and the row: "Unit for Amoxicillin 500 mg caps". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** What fits the text that is typed now. */
  options: Option[];
  onChoose: (option: Option) => void;
  /** Also shows them before anything is typed. */
  opensOnFocus?: boolean;
  row: number;
  column: string;
  enterTo?: string;
  placeholder?: string;
  hasError?: boolean;
}

/** A cell with usual answers to pick from, where any other text is fine too: "Box of 14". */
export function SuggestCell({
  label,
  value,
  onChange,
  options,
  onChoose,
  opensOnFocus = false,
  row,
  column,
  enterTo,
  placeholder,
  hasError,
}: SuggestCellProps) {
  const { colors } = useTheme();
  const id = useId();
  const anchor = useRef<View>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const isShown = isOpen && options.length > 0;
  const close = () => {
    setIsOpen(false);
    setActive(-1);
  };
  const choose = (option: Option) => {
    onChoose(option);
    close();
  };

  return (
    <View ref={anchor} className="w-full">
      <FieldBox isFocused={isFocused} hasError={hasError} className={CELL_BOX}>
        <TextInput
          value={value}
          onChangeText={(text) => {
            onChange(text);
            setActive(-1);
            setIsOpen(true);
          }}
          onFocus={() => {
            setIsFocused(true);
            if (opensOnFocus && !value) setIsOpen(true);
          }}
          onBlur={() => {
            setIsFocused(false);
            close();
          }}
          selectTextOnFocus
          role="combobox"
          aria-label={label}
          aria-expanded={isShown}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          autoCorrect={false}
          className={INPUT_CLASS}
          {...webProps({
            "aria-autocomplete": "list",
            "aria-controls": isShown ? id : undefined,
            "aria-activedescendant": isShown && active >= 0 ? optionId(id, active) : undefined,
            "aria-invalid": hasError ? true : undefined,
            dataSet: { cell: `${row}:${column}` },
            onKeyPress: (event) => {
              if (isShown && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                event.preventDefault();
                setActive(event.key === "ArrowDown" ? Math.min(active + 1, options.length - 1) : Math.max(active - 1, -1));
              } else if (isShown && event.key === "Enter" && options[active]) {
                event.preventDefault();
                choose(options[active]);
              } else if (stepInTable(event, row, column, enterTo)) {
                close();
              }
            },
          })}
        />
      </FieldBox>
      <DropPanel title={label} isOpen={isShown} onClose={close} anchor={anchor} minWidth={opensOnFocus ? 300 : 160} id={`${id}-panel`}>
        <OptionList id={id} label={label} options={options} value={value} active={active} onChoose={choose} />
      </DropPanel>
    </View>
  );
}

/** The ones that start with what is typed. None once it is one of them. */
export function startingWith(typed: string, all: string[]): string[] {
  const text = typed.trim().toLowerCase();
  if (all.some((one) => one.toLowerCase() === text)) return [];
  return all.filter((one) => one.toLowerCase().startsWith(text));
}

export const toOptions = (names: string[]): Option[] => names.map((name) => ({ value: name, label: name }));
