import { Children, Fragment, type ReactNode } from "react";
import { View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Tappable, type TapProps } from "./tappable";
import { Text } from "./text";

/** Rows in one card with lines between them, as on the Account page. */
export function MenuGroup({ title, children }: { title?: string; children: ReactNode }) {
  const rows = Children.toArray(children);
  return (
    <View className="gap-2">
      {title ? (
        <Text kind="label" tone="quiet" role="heading">
          {title}
        </Text>
      ) : null}
      <View className="overflow-hidden rounded-2xl border border-line bg-card web:md:rounded-xl">
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index ? <View className="mx-3.5 h-px bg-line" /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

interface MenuRowProps extends TapProps {
  icon: IconName;
  label: string;
  /** What it is set to now: "System", "2". */
  value?: string;
  isDanger?: boolean;
}

export function MenuRow({ icon, label, value, isDanger = false, ...tap }: MenuRowProps) {
  return (
    <Tappable
      {...tap}
      label={value ? `${label}, ${value}` : label}
      className="min-h-[52px] flex-row items-center gap-3 px-3.5 web:md:min-h-11"
      tapClassName="hover:bg-sunken active:bg-sunken"
    >
      <Icon name={icon} size={22} tone={isDanger ? "red" : "quiet"} />
      <Text kind="bare"
        tone={isDanger ? "red" : "text"}
        numberOfLines={1}
        className="mr-auto shrink text-[16px] font-medium leading-5 web:md:text-body-pc"
      >
        {label}
      </Text>
      {value ? (
        <Text tone="faint" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {tap.href ? <Icon name="chevron-right" size={20} tone="faint" /> : null}
    </Tappable>
  );
}
