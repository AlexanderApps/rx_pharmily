import { useNavigation } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";
import { guardBrowserBack } from "@/shared/utils/browser-back";
import { confirm, type ConfirmOptions } from "./use-confirm";

interface GuardOptions extends Omit<ConfirmOptions, "destructive"> {
  hasUnsavedChanges: boolean;
}

/**
 * Asks before a form with unsaved changes is left. There are three ways out: the app's own
 * back button and swipe, the browser's back button, which the router only hears about when
 * the address has already changed, and closing the tab, where a browser asks in its own words.
 * Call `allowLeaving` right before going on after a successful save.
 */
export function useUnsavedChangesGuard({ hasUnsavedChanges, title, message, confirmLabel, cancelLabel }: GuardOptions) {
  const navigation = useNavigation();
  const mustAsk = useRef(false);

  useEffect(() => {
    mustAsk.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  const ask = useCallback(
    () => confirm({ title, message, confirmLabel, cancelLabel, destructive: true }),
    [title, message, confirmLabel, cancelLabel],
  );
  const allowLeaving = useCallback(() => {
    mustAsk.current = false;
  }, []);

  useEffect(
    () =>
      navigation.addListener("beforeRemove", (event) => {
        if (!mustAsk.current) return;
        event.preventDefault();
        void ask().then((isSure) => {
          if (!isSure) return;
          mustAsk.current = false;
          navigation.dispatch(event.data.action);
        });
      }),
    [navigation, ask],
  );

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onClose = (event: BeforeUnloadEvent) => {
      if (mustAsk.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", onClose);
    return () => window.removeEventListener("beforeunload", onClose);
  }, []);

  useEffect(
    () =>
      guardBrowserBack(
        // Under another page it isn't what the button leaves.
        () => mustAsk.current && navigation.isFocused(),
        (leave) =>
          void ask().then((isSure) => {
            if (!isSure) return;
            mustAsk.current = false;
            leave();
          }),
      ),
    [navigation, ask],
  );

  return { allowLeaving };
}
