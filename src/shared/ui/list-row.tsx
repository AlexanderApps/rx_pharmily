import type { ReactNode } from "react";
import { View } from "react-native";
import { Tappable, type TapProps } from "./tappable";
import { Text } from "./text";

interface ListRowProps extends TapProps {
  /** The quiet first line: a code, or a kind of job. */
  top: string;
  title: string;
  note: string;
  /** A fourth line that matters, such as the pay. */
  strong?: string;
  /** At the end of the first line, usually a date. */
  end?: string;
  isSoon?: boolean;
  /** A status tag instead of a date. */
  tag?: ReactNode;
  isNew?: boolean;
  /** Before the text, such as a tile that tells the kinds apart. */
  lead?: ReactNode;
}

/**
 * One record in a list. A card on a phone and a flat row beside the record on a PC, with
 * the same facts in the same order.
 */
export function ListRow({ top, title, note, strong, end, isSoon, tag, isNew, lead, isSelected, ...tap }: ListRowProps) {
  const quiet = isSelected ? "quiet" : "faint";
  const text = (
    <>
      <View className="min-h-[18px] flex-row items-center gap-1.5">
        {isNew ? <View accessible aria-label="New" className="h-2 w-2 rounded-full bg-primary" /> : null}
        <Text kind="help" tone={quiet} numberOfLines={1} className="mr-auto shrink tabular-nums">
          {top}
        </Text>
        {end ? (
          <Text
            kind="help"
            tone={isSoon ? "amber" : quiet}
            numberOfLines={1}
            className={`shrink-0 ${isSoon ? "font-semibold" : ""}`}
          >
            {end}
          </Text>
        ) : null}
        {tag}
      </View>
      <Text kind="bare" numberOfLines={2} className="text-[16px] font-semibold leading-[22px] web:md:text-body-pc">
        {title}
      </Text>
      <Text kind="help" tone={isSelected ? "quiet" : "faint"} numberOfLines={1}>
        {note}
      </Text>
      {strong ? (
        <Text kind="strong" className="pt-0.5">
          {strong}
        </Text>
      ) : null}
    </>
  );
  return (
    <Tappable
      {...tap}
      isSelected={isSelected}
      className={`rounded-2xl border border-line bg-card p-3.5 web:md:rounded-none web:md:border-0 web:md:border-b web:md:px-4 web:md:py-[11px] ${lead ? "flex-row items-center gap-3" : "gap-0.5 web:md:gap-0"} ${isSelected ? "web:md:bg-tint" : ""}`}
      tapClassName={isSelected ? "active:bg-sunken web:md:hover:bg-tintHover" : "active:bg-sunken web:md:hover:bg-sunken"}
    >
      {lead ? (
        <>
          {lead}
          <View className="min-w-0 flex-1 gap-0.5 web:md:gap-0">{text}</View>
        </>
      ) : (
        text
      )}
    </Tappable>
  );
}
