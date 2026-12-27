import { Children, Fragment, type ReactNode } from "react";
import { View } from "react-native";

/** Rows with a line between them: in a card on a phone, straight on the page on a PC. */
export function RowGroup({ children }: { children: ReactNode }) {
  const rows = Children.toArray(children);
  if (!rows.length) return null;
  return (
    <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
      {rows.map((row, index) => (
        <Fragment key={index}>
          {index ? <View className="h-px bg-line" /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}
