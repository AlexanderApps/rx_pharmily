import { Platform } from "react-native";

export interface WebKey {
  key: string;
  shiftKey?: boolean;
  preventDefault: () => void;
}

type WebProps = Partial<{
  role: "listbox" | "menu" | "menuitem";
  onKeyDown: (event: WebKey) => void;
  /** The same, for a TextInput, which keeps onKeyDown to itself. */
  onKeyPress: (event: WebKey) => void;
  tabIndex: 0 | -1;
  dataSet: Record<string, string | undefined>;
  "aria-current": "true" | "page";
  "aria-sort": "ascending" | "descending" | "none";
  "aria-describedby": string;
  "aria-invalid": boolean;
  "aria-required": boolean;
  "aria-haspopup": "listbox" | "dialog" | "menu";
  "aria-controls": string;
  "aria-activedescendant": string;
  "aria-autocomplete": "list";
}>;

/** Props only a browser understands. React Native's types don't know them. */
export function webProps(props: WebProps): object {
  return Platform.OS === "web" ? props : {};
}

/** The space bar only works on buttons by itself. This adds it to tick boxes and switches. */
export function pressOnSpace(onPress: () => void): object {
  return webProps({
    onKeyDown: (event) => {
      if (event.key !== " ") return;
      event.preventDefault();
      onPress();
    },
  });
}
