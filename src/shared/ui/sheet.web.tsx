import { Modal, Pressable, ScrollView, View } from "react-native";
import { useLayout } from "@/shared/layout/use-layout";
import { IconButton } from "./icon-button";
import type { SheetProps } from "./sheet";
import { Text } from "./text";

/** From the bottom edge on a phone's browser, a dialog in the middle on a PC. */
export function Sheet({ title, note, isOpen, onClose, isTall = false, isWide = false, footer, children }: SheetProps) {
  const layout = useLayout();
  // Modals stack in the order they were added to the page, so this one is only added
  // when it opens. Otherwise it could open behind another.
  if (!isOpen) return null;
  return (
    <Modal visible transparent animationType={layout === "phone" ? "slide" : "fade"} onRequestClose={onClose}>
      <View className="flex-1 justify-end md:items-center md:justify-center md:p-6">
        <Pressable aria-hidden tabIndex={-1} onPress={onClose} className="absolute inset-0 bg-black/45" />
        <View
          role="dialog"
          aria-label={title}
          className={`max-h-[90%] w-full rounded-t-3xl bg-surface shadow-pop ${isWide ? "md:max-w-[520px]" : "md:max-w-[440px]"} md:rounded-2xl ${isTall ? "h-[90%] md:h-[560px]" : ""}`}
        >
          <View className="flex-row items-start pb-2 pl-5 pr-3 pt-4">
            <View className="mr-auto shrink gap-1 pr-2">
              <Text className="!text-[18px] font-bold !leading-6 md:!text-[16px] md:!font-semibold" role="heading">
                {title}
              </Text>
              {note ? <Text tone="quiet">{note}</Text> : null}
            </View>
            <View className="-mt-2 md:-mt-1.5">
              <IconButton icon="close" label="Close" onPress={onClose} />
            </View>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName={footer ? "" : "pb-4"}>
            {children}
          </ScrollView>
          {footer ? <View className="flex-row gap-2.5 px-5 pb-5 pt-3 md:justify-end">{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
