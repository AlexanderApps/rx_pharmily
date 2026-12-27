import { useState, type ReactNode } from "react";
import { TextInput, View } from "react-native";
import { useLayout } from "@/shared/layout/use-layout";
import { useTheme } from "@/shared/theme/use-theme";
import { FieldBox, INPUT_CLASS } from "./field";
import { IconButton } from "./icon-button";
import type { PressAction } from "./use-press";
import { webProps } from "./web-props";

interface MessageFieldProps {
  value: string;
  onChange: (text: string) => void;
  onSend: PressAction;
  /** There is something to send. */
  isReady: boolean;
  maxLength: number;
  label?: string;
  /** Before the field, such as what can be added to it. */
  start?: ReactNode;
}

/** Where a message is written. It grows with the text, and its button sends it. */
export function MessageField({ value, onChange, onSend, isReady, maxLength, label = "Write a message", start }: MessageFieldProps) {
  const { colors } = useTheme();
  const isPhone = useLayout() === "phone";
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View className="flex-row items-end gap-1.5 web:md:gap-2">
      {start}
      <View className="min-w-0 flex-1">
        <FieldBox isFocused={isFocused} className="items-center py-2.5 web:md:py-2">
          <TextInput
            value={value}
            onChangeText={onChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            multiline
            numberOfLines={1}
            maxLength={maxLength}
            aria-label={label}
            placeholder={label}
            placeholderTextColor={colors.faint}
            selectionColor={colors.primary}
            className={`${INPUT_CLASS} max-h-[120px] leading-[22px] web:[field-sizing:content] web:md:leading-5`}
            {...webProps({
              // On a PC Enter sends, and Shift with it starts a new line.
              onKeyPress: (event) => {
                if (isPhone || event.key !== "Enter" || event.shiftKey) return;
                event.preventDefault();
                if (isReady) void onSend();
              },
            })}
          />
        </FieldBox>
      </View>
      <IconButton icon="send" label="Send" isMain isDisabled={!isReady} onPress={onSend} />
    </View>
  );
}
