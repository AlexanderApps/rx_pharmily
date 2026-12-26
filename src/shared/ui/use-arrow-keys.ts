import { useRef } from "react";
import type { View } from "react-native";
import { webProps } from "./web-props";

/**
 * For a group where one is chosen, as browsers do it: Tab reaches the group once, then
 * the arrow keys move and choose. Give each item the props for its place.
 */
export function useArrowKeys<T>(values: readonly T[], value: T | null, onChange: (value: T) => void) {
  const items = useRef<(View | null)[]>([]);
  const chosen = value === null ? 0 : Math.max(values.indexOf(value), 0);

  return (index: number) => ({
    ref: (node: View | null) => {
      items.current[index] = node;
    },
    ...webProps({
      onKeyDown: (event) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step && event.key !== " ") return;
        event.preventDefault();
        const next = step ? (index + step + values.length) % values.length : index;
        onChange(values[next]);
        items.current[next]?.focus();
      },
    }),
    tabIndex: index === chosen ? (0 as const) : (-1 as const),
  });
}
