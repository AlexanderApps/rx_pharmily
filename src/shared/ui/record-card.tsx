import type { ReactNode } from "react";
import { View } from "react-native";
import { Card } from "./card";
import type { TapProps } from "./tappable";
import { Text } from "./text";

interface RecordCardProps extends TapProps {
  top: string;
  tag: ReactNode;
  title: string;
  note: string;
  /** Under the line: what came of it. */
  foot: string;
  /** Something waits for this person. */
  isWaiting?: boolean;
}

/** One of someone's own records among cards, such as a donation they gave. */
export function RecordCard({ top, tag, title, note, foot, isWaiting, ...tap }: RecordCardProps) {
  return (
    <Card {...tap} className="p-3.5 web:md:flex-1 web:md:p-4">
      <View className="min-h-[20px] flex-row items-center gap-2 pb-1">
        <Text kind="help" tone="faint" numberOfLines={1} className="mr-auto shrink tabular-nums">
          {top}
        </Text>
        {tag}
      </View>
      <Text kind="bare" numberOfLines={2} className="text-[16px] font-semibold leading-[22px] web:md:text-[15px]">
        {title}
      </Text>
      <Text kind="help" tone="quiet" numberOfLines={2} className="pt-0.5">
        {note}
      </Text>
      <View className="mt-auto pt-2.5">
        <View className="h-px bg-line" />
        <Text kind="help" tone={isWaiting ? "amber" : "faint"} className={`pt-2.5 ${isWaiting ? "font-semibold" : ""}`}>
          {foot}
        </Text>
      </View>
    </Card>
  );
}
