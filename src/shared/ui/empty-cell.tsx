import { View } from "react-native";
import { Text } from "./text";

/** Where a cell of the next row will be, in a table people type in. */
export function EmptyCell({ text, isEnd = false }: { text: string; isEnd?: boolean }) {
  return (
    <View aria-hidden className={`min-h-[34px] w-full justify-center rounded-lg border border-line px-2.5 ${isEnd ? "items-end" : ""}`}>
      <Text tone="faint">{text}</Text>
    </View>
  );
}
