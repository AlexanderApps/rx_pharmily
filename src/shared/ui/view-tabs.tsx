import { Pressable, ScrollView } from "react-native";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface ViewTabsProps<T extends string> {
  label: string;
  views: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Closer together on a PC, for five of them over a list. */
  isTight?: boolean;
}

/** Switches between views of one list: chips on phones, tabs on a PC. If they don't fit, they scroll sideways, or take a second row when tight. */
export function ViewTabs<T extends string>({ label, views, value, onChange, isTight = false }: ViewTabsProps<T>) {
  const item = useArrowKeys(
    views.map((view) => view.value),
    value,
    onChange,
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      role="tablist"
      aria-label={label}
      className="-m-1 flex-grow-0"
      // Room for the focus ring, which the scrolling edge would cut off.
      contentContainerClassName={`gap-2 p-1 ${isTight ? "web:md:w-full web:md:flex-wrap web:md:gap-x-0.5 web:md:gap-y-1" : "web:md:gap-1"}`}
    >
      {views.map((view, index) => {
        const isChosen = view.value === value;
        return (
          <Pressable
            key={view.value}
            role="tab"
            aria-selected={isChosen}
            onPress={() => onChange(view.value)}
            className={`min-h-10 items-center justify-center rounded-full border px-[15px] web:md:min-h-8 web:md:rounded-lg web:md:border-transparent ${isTight ? "web:md:px-[7px]" : "web:md:px-3"} ${isChosen ? "border-primary bg-tint" : "border-strong hover:bg-sunken active:bg-sunken"}`}
            {...item(index)}
          >
            <Text kind="label" tone={isChosen ? "onTint" : "quiet"} className={isChosen ? "font-semibold" : ""}>
              {view.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
