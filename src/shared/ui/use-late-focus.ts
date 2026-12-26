import { useEffect, type RefObject } from "react";
import { Platform, type TextInput } from "react-native";

const EVERY = 60;
const MOST_TRIES = 10;

/** A browser won't focus a field in a dialog that is still sliding in, so keep trying until it is there. */
export function useLateFocus(input: RefObject<TextInput | null>, isWanted = false) {
  useEffect(() => {
    if (!isWanted || Platform.OS !== "web") return;
    let tries = 0;
    const timer = setInterval(() => {
      if (input.current?.isFocused() || ++tries > MOST_TRIES) return clearInterval(timer);
      input.current?.focus();
    }, EVERY);
    return () => clearInterval(timer);
  }, [input, isWanted]);
}
