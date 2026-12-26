import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { Sheet } from "./sheet";

export interface Filters {
  body: ReactNode;
  /** How many are set. */
  count: number;
  /** How many results they leave, when that is known: "Show 3". */
  found?: number;
  onClear: () => void;
}

/** Opens the filters: a sheet on phones, a dialog on a PC. The list behind it changes at once. */
export function FilterButton({ body, count, found, onClear }: Filters) {
  const [isOpen, setIsOpen] = useState(false);
  const isPhone = useLayout() === "phone";
  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);
  return (
    <>
      {isPhone ? (
        <IconButton icon="filter-variant" label="Filter" isFilled badge={count || undefined} badgeNote="set" onPress={open} />
      ) : (
        <Button kind="outline" icon="filter-variant" label={count ? `Filter (${count})` : "Filter"} onPress={open} />
      )}
      <Sheet
        title="Filter"
        isOpen={isOpen}
        onClose={close}
        footer={
          <>
            <Button kind="outline" label="Clear" isWide="phone" onPress={onClear} />
            <Button label={found === undefined ? "Show results" : `Show ${found}`} isWide="phone" onPress={close} />
          </>
        }
      >
        <View className="gap-5 px-5 pb-2 pt-1">{body}</View>
      </Sheet>
    </>
  );
}
