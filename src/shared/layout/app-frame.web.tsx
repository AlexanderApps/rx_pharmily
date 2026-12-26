import { router } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import { SearchDialog } from "@/shared/ui/search-dialog";
import { FrameContext, type FrameValue } from "./frame-context";
import { useSearchDialog } from "./search-dialog-store";
import { Sidebar } from "./sidebar";
import { useLayout } from "./use-layout";

export function AppFrame({ value, children }: { value: FrameValue; children: ReactNode }) {
  const isPhone = useLayout() === "phone";
  const { isOpen, open, close } = useSearchDialog();
  const searchPage = value.links.search;

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      if (isPhone) router.push(searchPage);
      // Never over another dialog, which would be left open behind it.
      else if (!document.querySelector('[aria-modal="true"]')) open();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [isPhone, open, searchPage]);

  return (
    <FrameContext.Provider value={value}>
      <View className="flex-1 flex-row">
        {isPhone ? null : <Sidebar />}
        <View className="min-w-0 flex-1">{children}</View>
      </View>
      {isOpen && !isPhone ? <SearchDialog {...value.search} onClose={close} /> : null}
    </FrameContext.Provider>
  );
}
