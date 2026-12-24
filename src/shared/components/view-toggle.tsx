import React, { useRef } from "react";
import { Pressable, Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Radii } from "@/shared/constants/radii";
import { STATE_LAYER, focusRingStyle } from "@/shared/constants/state-layer";
import { noSelectStyle } from "@/shared/constants/text-selection";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export interface ViewToggleOption<V extends string> {
  value: V;
  label: string;
  icon: IconName;
}

interface ViewToggleProps<V extends string> {
  options: [ViewToggleOption<V>, ViewToggleOption<V>];
  value: V;
  onChange: (value: V) => void;
  accessibilityLabel: string;
}

// react-native-web forwards onKeyDown, React Native's types do not declare it.
interface WebKeyEvent {
  key: string;
  preventDefault: () => void;
}

// Two-option segmented control (radiogroup) with a roving tabindex: the
// selected radio is the only tab stop; arrow keys move and select.
function ViewToggle<V extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: ViewToggleProps<V>) {
  const { colors } = useTheme();
  const refs = useRef<Array<View | null>>([]);

  const move = (from: number, delta: number) => {
    const next = (from + delta + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <View
      role="radiogroup"
      aria-label={accessibilityLabel}
      style={{
        flexDirection: "row",
        height: 36,
        borderRadius: Radii.sm,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        padding: 2,
        gap: 2,
      }}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        const fg = selected ? colors.onPrimaryContainer : colors.text;
        const keyHandler = {
          onKeyDown: (e: WebKeyEvent) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") {
              e.preventDefault();
              move(index, 1);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
              e.preventDefault();
              move(index, -1);
            } else if (e.key === " " || e.key === "Spacebar") {
              // Enter is handled by Pressable; Space is not for role="radio".
              e.preventDefault();
              onChange(option.value);
            }
          },
        } as object;

        return (
          <Pressable
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            role="radio"
            aria-checked={selected}
            accessibilityLabel={option.label}
            tabIndex={selected ? 0 : -1}
            onPress={() => onChange(option.value)}
            hitSlop={{ top: 4, bottom: 4 }}
            {...keyHandler}
          >
            {({ hovered, pressed, focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
              <View
                style={[
                  {
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    paddingHorizontal: 10,
                    borderRadius: Radii.sm - 2,
                    backgroundColor: selected ? colors.primaryContainer : "transparent",
                  },
                  focusRingStyle(focused, colors.focusRing),
                ]}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: Radii.sm - 2,
                    backgroundColor: fg,
                    opacity: pressed ? STATE_LAYER.pressed : hovered ? STATE_LAYER.hover : 0,
                  }}
                />
                <MaterialCommunityIcons name={option.icon} size={16} color={fg} />
                <Text
                  numberOfLines={1}
                  style={{ color: fg, fontSize: 13, lineHeight: 18, fontWeight: "600", ...noSelectStyle }}
                >
                  {option.label}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export default ViewToggle;
