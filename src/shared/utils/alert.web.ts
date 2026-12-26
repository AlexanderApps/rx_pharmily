import type { AlertButton } from "react-native";
import { confirm } from "@/shared/hooks/use-confirm";

// The web version of React Native's Alert, which does nothing in a browser.
// A dialog rather than a toast: many of these messages are raised from
// inside a modal, where a toast would sit behind it and be missed.
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const cancel = buttons?.find((button) => button.style === "cancel");
    const action = buttons?.filter((button) => button !== cancel).pop();

    confirm({
      title,
      message,
      confirmLabel: action?.text ?? "OK",
      cancelLabel: cancel?.text,
      destructive: action?.style === "destructive",
      messageOnly: !cancel,
    }).then((confirmed) => {
      if (confirmed) action?.onPress?.();
      else cancel?.onPress?.();
    });
  },
};
