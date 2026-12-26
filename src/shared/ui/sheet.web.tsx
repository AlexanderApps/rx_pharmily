import { Modal, Pressable, ScrollView, View } from "react-native";
import { useLayout } from "@/shared/layout/use-layout";
import { IconButton } from "./icon-button";
import type { SheetProps } from "./sheet";
import { Text } from "./text";

/** From the bottom edge on a phone's browser, a dialog in the middle on a PC. */
export function Sheet({ title, isOpen, onClose, isTall = false, children }: SheetProps) {
  const layout = useLayout();
  // Modals stack in the order they were added to the page, so this one is only added
  // when it opens. Otherwise it could open behind another.
  if (!isOpen) return null;
  return (
    <Modal visible transparent animationType={layout === "phone" ? "slide" : "fade"} onRequestClose={onClose}>
      <View className="flex-1 justify-end md:items-center md:justify-center md:p-6">
        <Pressable
          aria-hidden
          tabIndex={-1}
          onPress={onClose}
          className="absolute inset-0 bg-black/45"
        />
        <View
          className={`max-h-[90%] w-full rounded-t-3xl bg-surface pb-4 shadow-pop md:max-w-[480px] md:rounded-2xl ${isTall ? "h-[90%] md:h-[560px]" : ""}`}
        >
          <View className="flex-row items-center py-2 pl-5 pr-3">
            <Text kind="section" role="heading" className="mr-auto">
              {title}
            </Text>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}
