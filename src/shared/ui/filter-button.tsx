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

interface FilterSheetProps extends Omit<Filters, "count"> {
  isOpen: boolean;
  onClose: () => void;
}

/** The filters: a sheet on phones, a dialog on a PC. The list behind it changes at once. */
export function FilterSheet({ body, found, onClear, isOpen, onClose }: FilterSheetProps) {
  return (
    <Sheet
      title="Filter"
      isOpen={isOpen}
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" label="Clear" isWide="phone" onPress={onClear} />
          <Button label={found === undefined ? "Show results" : `Show ${found}`} isWide="phone" onPress={onClose} />
        </>
      }
    >
      <View className="gap-5 px-5 pb-2 pt-1">{body}</View>
    </Sheet>
  );
}

/** Opens the filters, from beside a search field. */
export function FilterButton({ count, ...filters }: Filters) {
  const [isOpen, setIsOpen] = useState(false);
  const isPhone = useLayout() === "phone";
  const open = () => setIsOpen(true);
  return (
    <>
      {isPhone ? (
        <IconButton icon="filter-variant" label="Filter" isFilled badge={count || undefined} badgeNote="set" onPress={open} />
      ) : (
        <Button kind="outline" icon="filter-variant" label={count ? `Filter (${count})` : "Filter"} onPress={open} />
      )}
      <FilterSheet {...filters} isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
