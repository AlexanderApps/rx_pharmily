import { useRef } from "react";
import { Pressable, TextInput, View } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { INPUT_CLASS } from "./field";
import { Icon } from "./icon";
import { useLateFocus } from "./use-late-focus";
import { webProps } from "./web-props";

interface SearchFieldProps {
  /** What it searches, such as "Search medicine". Also the placeholder. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  isAutoFocused?: boolean;
}

/** Keeps the phone's soft search box. On a PC it looks like the other fields. */
export function SearchField({ label, value, onChange, onSubmit, isAutoFocused }: SearchFieldProps) {
  const { colors } = useTheme();
  const input = useRef<TextInput>(null);
  useLateFocus(input, isAutoFocused);
  return (
    <View
      className="min-h-12 flex-row items-center gap-2.5 rounded-[14px] border border-line bg-card pl-3.5 pr-1.5 web:md:min-h-[38px] web:md:gap-2 web:md:rounded-lg web:md:border-strong web:md:pl-3"
      {...webProps({ dataSet: { field: "" } })}
    >
      <Icon name="magnify" size={20} tone="faint" />
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        autoFocus={isAutoFocused}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        role="searchbox"
        aria-label={label}
        placeholder={label}
        placeholderTextColor={colors.faint}
        selectionColor={colors.primary}
        className={INPUT_CLASS}
      />
      {value ? (
        <Pressable
          role="button"
          aria-label="Clear search"
          onPress={() => {
            onChange("");
            input.current?.focus();
          }}
          hitSlop={6}
          className="h-9 w-9 items-center justify-center rounded-full hover:bg-sunken web:md:h-7 web:md:w-7 web:md:rounded-md"
        >
          <Icon name="close" size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}
