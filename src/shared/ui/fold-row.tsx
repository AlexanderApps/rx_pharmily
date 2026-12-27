import { Pressable, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";

interface FoldRowProps {
  title: string;
  text: string;
  isOpen: boolean;
  onToggle: () => void;
}

/** A question that shows its answer under it when it is pressed. */
export function FoldRow({ title, text, isOpen, onToggle }: FoldRowProps) {
  return (
    <View>
      <Pressable
        role="button"
        aria-expanded={isOpen}
        onPress={onToggle}
        className="-mx-2 min-h-12 flex-row items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-sunken active:bg-sunken web:md:min-h-11 web:md:py-2"
      >
        <Text kind="strong" className="min-w-0 flex-1">
          {title}
        </Text>
        <Icon name={isOpen ? "chevron-up" : "chevron-down"} size={20} tone="faint" />
      </Pressable>
      {isOpen ? (
        <Text tone="quiet" selectable className="max-w-[720px] pb-3 pr-8">
          {text}
        </Text>
      ) : null}
    </View>
  );
}
