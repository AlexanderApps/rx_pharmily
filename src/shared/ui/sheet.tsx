import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useEffect, useRef, type ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/shared/theme/use-theme";
import { Text } from "./text";

export interface SheetProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  /** Tall from the start, for a list that is still loading or a search. */
  isTall?: boolean;
  children: ReactNode;
}

const backdrop = (props: BottomSheetBackdropProps) => (
  <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />
);

/** Slides up from the bottom of a phone. Closes on a swipe down, a tap outside or the back button. */
export function Sheet({ title, isOpen, onClose, isTall = false, children }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (isOpen) sheet.current?.present();
    else sheet.current?.dismiss();
  }, [isOpen]);

  // Android's back button would otherwise leave the screen behind the sheet.
  useEffect(() => {
    if (!isOpen) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [isOpen, onClose]);

  return (
    <BottomSheetModal
      ref={sheet}
      onDismiss={onClose}
      topInset={insets.top}
      snapPoints={isTall ? ["90%"] : undefined}
      enableDynamicSizing={!isTall}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: 24 }}
      handleIndicatorStyle={{ backgroundColor: colors.strong, width: 36 }}
      accessibilityLabel={title}
    >
      <View className="px-5 pb-2 pt-1">
        <Text kind="section" role="heading">
          {title}
        </Text>
      </View>
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}
