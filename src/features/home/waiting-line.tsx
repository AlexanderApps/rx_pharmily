import { Icon } from "@/shared/ui/icon";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import type { Waiting } from "./waiting";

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
