import { Pressable, View } from "react-native";
import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

interface FiltersInUseProps {
  filters: { key: string; label: string }[];
  onRemove: (key: string) => void;
  onClear: () => void;
}

/** Sits above the results, so people can see why the list is short. */
export function FiltersInUse({ filters, onRemove, onClear }: FiltersInUseProps) {
  if (!filters.length) return null;
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {filters.map(({ key, label }) => (
        <Pressable
          key={key}
          role="button"
          aria-label={`Remove ${label}`}
          onPress={() => onRemove(key)}
          hitSlop={6}
          className="min-h-9 flex-row items-center gap-1.5 rounded-lg bg-sunken px-2.5 hover:bg-press active:bg-press web:md:min-h-[30px]"
        >
          <Text kind="help" className="font-medium">{label}</Text>
          <Icon name="close" size={15} />
        </Pressable>
      ))}
      <Button kind="plain" label="Clear all" onPress={onClear} />
    </View>
  );
}
