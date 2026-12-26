import type { ReactNode } from "react";
import { View } from "react-native";
import { Card } from "./card";
import type { TapProps } from "./tappable";
import { Text } from "./text";

interface BrowseCardProps extends TapProps {
  title: string;
  /** The number people look for: "65 boxes". */
  amount: string;
  tag?: ReactNode;
  tagNote?: string;
  place: string;
}

/** For looking through many things side by side, such as donations. */
export function BrowseCard({ title, amount, tag, tagNote, place, ...tap }: BrowseCardProps) {
  return (
    <Card {...tap} className="p-3.5 web:md:flex-1 web:md:p-4">
      <Text kind="bare" numberOfLines={2} className="text-[15px] font-medium leading-[22px]">
        {title}
      </Text>
      <Text kind="title" className="pt-0.5 web:md:!font-bold">
        {amount}
      </Text>
      <View className="flex-row flex-wrap items-center gap-2 pt-1">
        {tag}
        {tagNote ? (
          <Text kind="help" tone="faint">
            {tagNote}
          </Text>
        ) : null}
      </View>
      <View className="my-2.5 h-px bg-line" />
      <Text kind="help" tone="quiet" numberOfLines={2}>
        {place}
      </Text>
    </Card>
  );
}
