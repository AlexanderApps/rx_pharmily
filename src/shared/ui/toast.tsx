import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToastStore, type ToastKind, type ToastMessage } from "@/shared/hooks/use-toast";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

const SHOWN_FOR = 5000;

const LOOK: Record<ToastKind, { icon: IconName; tone: "toastGood" | "toastBad" | "toastAction" }> = {
  good: { icon: "check-circle", tone: "toastGood" },
  bad: { icon: "alert-circle", tone: "toastBad" },
  info: { icon: "information", tone: "toastAction" },
};

/** One for the whole app, in OverlayProvider. It sits above the tabs and the main button. */
export function Toasts() {
  const current = useToastStore((state) => state.current);
  const hide = useToastStore((state) => state.hide);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current || current.kind === "bad") return;
    const timer = setTimeout(() => hide(current.id), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [current, hide]);

  if (!current) return null;
  return (
    <View
      style={{ bottom: insets.bottom + 88 }}
      className="pointer-events-box-none absolute left-0 right-0 z-50 items-center px-4 web:md:!bottom-6"
    >
      <Toast key={current.id} message={current} onHide={() => hide(current.id)} />
    </View>
  );
}

export function Toast({ message, onHide }: { message: ToastMessage; onHide: () => void }) {
  const { kind, text, action } = message;
  const { icon, tone } = LOOK[kind];
  return (
    <View
      role={kind === "bad" ? "alert" : "status"}
      accessibilityLiveRegion={kind === "bad" ? "assertive" : "polite"}
      className="min-h-12 w-full max-w-[420px] flex-row items-center gap-2.5 rounded-[14px] bg-toast py-1.5 pl-3.5 pr-1.5 shadow-pop web:md:min-h-11 web:md:rounded-[10px]"
    >
      <Icon name={icon} size={20} tone={tone} />
      <Text tone="onToast" className="mr-auto shrink py-1 font-medium">
        {text}
      </Text>
      {action ? (
        <Pressable
          role="button"
          onPress={() => {
            onHide();
            action.onPress();
          }}
          className="min-h-9 justify-center rounded-lg px-2 active:opacity-70"
        >
          <Text kind="button" tone="toastAction">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
      {kind === "bad" || !action ? (
        <Pressable
          role="button"
          aria-label="Close message"
          onPress={onHide}
          hitSlop={6}
          className="h-9 w-9 items-center justify-center rounded-lg active:opacity-70"
        >
          <Icon name="close" size={18} tone="onToast" />
        </Pressable>
      ) : null}
    </View>
  );
}
