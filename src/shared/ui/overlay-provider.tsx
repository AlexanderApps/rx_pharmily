import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import type { PropsWithChildren } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ConfirmSheet } from "./confirm-sheet";
import { ToastLayer } from "./toast-layer";

/** Where sheets and messages are drawn on a phone. Goes inside ThemeProvider, so they get the colours. */
export function OverlayProvider({ children }: PropsWithChildren) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        {children}
        <ConfirmSheet />
      </BottomSheetModalProvider>
      <ToastLayer />
    </GestureHandlerRootView>
  );
}
