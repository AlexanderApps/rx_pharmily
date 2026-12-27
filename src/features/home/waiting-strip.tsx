import { View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import type { Waiting } from "./waiting";

/** Across the top of a PC. Only what there is, so nothing at all on a quiet day. */
export function WaitingStrip({ waiting }: { waiting: Waiting[] }) {
  if (!waiting.length) return null;
  return (
    <View role="region" aria-label="Waiting for you" className="flex-row overflow-hidden rounded-xl border border-line bg-surface">
      {waiting.map(({ app, count, label, note, isSoon, href }, index) => (
        <Tappable
          key={app}
          href={href}
          label={`${count} ${label}. ${note}`}
          className={`min-h-16 min-w-0 flex-1 flex-row items-center gap-3.5 px-[18px] py-3 ${index ? "border-l border-line" : ""}`}
          tapClassName="hover:bg-sunken active:bg-press"
        >
          <Text kind="bare" className="text-[24px] font-bold leading-[30px] tabular-nums">
            {count}
          </Text>
          <View className="min-w-0 flex-1">
            <Text kind="strong" numberOfLines={2}>
              {label}
            </Text>
            <Text kind="help" tone={isSoon ? "amber" : "faint"} numberOfLines={2}>
              {note}
            </Text>
          </View>
        </Tappable>
      ))}
    </View>
  );
}

/** The one that matters most, on a phone: what closes soon, or else the first there is. */
export function WaitingLine({ waiting }: { waiting: Waiting[] }) {
  const first = waiting.find((one) => one.isSoon) ?? waiting[0];
  if (!first) return null;
  const { line, isSoon, href } = first;
  const tone = isSoon ? "amber" : "onTint";
  return (
    <Tappable
      href={href}
      className={`min-h-[46px] flex-row items-center gap-2.5 rounded-2xl px-4 py-2.5 ${isSoon ? "bg-amberTint" : "bg-tint"}`}
      tapClassName="active:opacity-70"
    >
      <Icon name={isSoon ? "clock-outline" : "inbox-arrow-down-outline"} size={20} tone={tone} />
      <Text tone={tone} numberOfLines={2} className="min-w-0 flex-1 font-semibold">
        {line}
      </Text>
      <Icon name="chevron-right" size={20} tone={tone} />
    </Tappable>
  );
}
