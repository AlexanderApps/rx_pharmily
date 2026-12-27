import type { ReactNode } from "react";
import { View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export interface Detail {
  label: string;
  /** Leave empty for "Not given". */
  value: ReactNode;
  /** Shown on phones only. */
  icon?: IconName;
}

/** A name on the left, what it is on the right. A card on phones, plain lines on a PC. */
export function DetailRows({ details }: { details: Detail[] }) {
  return (
    <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
      {details.map(({ label, value, icon }, index) => (
        <View
          key={label}
          className={`min-h-[47px] flex-row items-center gap-3 py-2 web:md:min-h-9 web:md:border-b web:md:border-t-0 web:md:border-line web:md:py-1.5 ${index ? "border-t border-line" : ""}`}
        >
          {icon ? (
            <View className="web:md:hidden">
              <Icon name={icon} size={20} />
            </View>
          ) : null}
          <Text tone="quiet" className="mr-auto web:md:text-label">
            {label}
          </Text>
          {typeof value === "string" || value == null ? (
            <Text
              tone={value ? "text" : "faint"}
              className={`shrink text-right tabular-nums web:md:text-label ${value ? "font-semibold" : ""}`}
            >
              {value || "Not given"}
            </Text>
          ) : (
            <View className="shrink">{value}</View>
          )}
        </View>
      ))}
    </View>
  );
}
