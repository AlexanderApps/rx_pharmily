import { useEffect } from "react";
import { Platform, Pressable, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { webProps } from "./web-props";

export interface Option<T extends string = string> {
  value: T;
  label: string;
  /** A quieter second line, such as the strength or the place. */
  note?: string;
}

export const optionId = (listId: string, index: number) => `${listId}-${index}`;

interface OptionListProps<T extends string> {
  id: string;
  label: string;
  options: Option<T>[];
  value: T | null;
  /** The row the arrow keys are on. -1 for none. */
  active: number;
  onChoose: (option: Option<T>) => void;
}

/** The rows inside a picker: 50 px on phones, 36 px on a PC. */
export function OptionList<T extends string>({ id, label, options, value, active, onChoose }: OptionListProps<T>) {
  useEffect(() => {
    if (Platform.OS === "web" && active >= 0) {
      document.getElementById(optionId(id, active))?.scrollIntoView({ block: "nearest" });
    }
  }, [id, active]);

  return (
    <View nativeID={id} aria-label={label} className="web:md:p-1" {...webProps({ role: "listbox" })}>
      {options.map((option, index) => {
        const isChosen = option.value === value;
        return (
          <Pressable
            key={option.value}
            nativeID={optionId(id, index)}
            role="option"
            aria-selected={isChosen}
            onPress={() => onChoose(option)}
            className={`min-h-[50px] flex-row items-center gap-3 px-5 py-2 active:bg-press web:md:min-h-9 web:md:rounded-md web:md:px-2.5 web:md:py-1.5 ${isChosen ? "bg-tint" : index === active ? "bg-sunken" : "hover:bg-sunken"}`}
          >
            <View className="min-w-0 flex-1">
              <Text kind="bare"
                tone={isChosen ? "onTint" : "text"}
                className={`text-[16px] leading-[22px] web:md:text-body-pc ${isChosen ? "font-semibold" : ""}`}
              >
                {option.label}
              </Text>
              {option.note ? (
                <Text kind="help" tone={isChosen ? "onTint" : "faint"}>
                  {option.note}
                </Text>
              ) : null}
            </View>
            {isChosen ? <Icon name="check" size={18} tone="onTint" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
