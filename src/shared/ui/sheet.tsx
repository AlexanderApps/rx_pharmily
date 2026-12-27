import {
  BottomSheetBackdrop,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
} from "@gorhom/bottom-sheet";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/shared/theme/use-theme";
import { Text } from "./text";

export interface SheetProps {
  title: string;
  /** A line under the title: what will happen, or who will be told. */
  note?: string;
  isOpen: boolean;
  onClose: () => void;
  /** Tall from the start, for a list that is still loading or a search. */
  isTall?: boolean;
  /** Wider on a PC, for a form. */
  isWide?: boolean;
  /** Its buttons. They stay in view while the rest scrolls. Use isWide="phone". */
  footer?: ReactNode;
  children?: ReactNode;
}

const backdrop = (props: BottomSheetBackdropProps) => (
  <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} />
);

/** Slides up from the bottom of a phone. Closes on a swipe down, a tap outside or the back button. */
export function Sheet({ title, note, isOpen, onClose, isTall = false, footer, children }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);
  const [footerHeight, setFooterHeight] = useState(0);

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

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) =>
      footer ? (
        <BottomSheetFooter {...props}>
          <View
            onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
            style={{ paddingBottom: insets.bottom + 12 }}
            className="flex-row gap-2.5 bg-surface px-5 pt-3"
          >
            {footer}
          </View>
        </BottomSheetFooter>
      ) : null,
    [footer, insets.bottom],
  );

  return (
    <BottomSheetModal
      ref={sheet}
      onDismiss={onClose}
      topInset={insets.top}
      snapPoints={isTall ? ["90%"] : undefined}
      enableDynamicSizing={!isTall}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backdropComponent={backdrop}
      footerComponent={footer ? renderFooter : undefined}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: 24 }}
      handleIndicatorStyle={{ backgroundColor: colors.strong, width: 36 }}
      accessibilityLabel={title}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: footer ? footerHeight : insets.bottom + 16 }}
      >
        <View className="gap-1 px-5 pb-2 pt-1">
          <Text className="!text-[18px] font-bold !leading-6" role="heading">
            {title}
          </Text>
          {note ? <Text tone="quiet">{note}</Text> : null}
        </View>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}
