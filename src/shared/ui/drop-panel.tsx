import type { ReactNode, RefObject } from "react";
import type { View } from "react-native";
import { Sheet } from "./sheet";

export interface DropPanelProps {
  /** The sheet's title on a phone, and its name for screen readers on a PC. */
  title: string;
  isOpen: boolean;
  onClose: () => void;
  /** The field it belongs to. On a PC the panel opens right under it. */
  anchor: RefObject<View | null>;
  /** Wider than the field, for a calendar. */
  minWidth?: number;
  isTall?: boolean;
  /** Lines up with the right edge instead, for a menu at the end of a row. */
  isAtEnd?: boolean;
  id?: string;
  /** For a panel with links and buttons of its own: Tab moves inside it, not in the field. */
  holdsFocus?: boolean;
  children: ReactNode;
}

/** What a field opens: a list or a calendar. A sheet on phones, a panel under the field on a PC. */
export function DropPanel({ title, isOpen, onClose, isTall, children }: DropPanelProps) {
  return <Sheet {...{ title, isOpen, onClose, isTall, children }} />;
}
