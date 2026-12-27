import type { Href } from "expo-router";
import type { ReactNode } from "react";
import type { IconName } from "@/shared/ui/icon";
import type { PressAction } from "@/shared/ui/use-press";

export interface PageAction {
  label: string;
  icon: IconName;
  onPress: PressAction;
  busyLabel?: string;
  /**
   * One "main" per page. "icon" shows only the icon, for print, share and bookmark.
   * "menu" is always under the three dots. Anything else is an outline button on a PC.
   */
  kind?: "main" | "outline" | "danger" | "icon" | "menu";
  /** Red in the menu, for cancelling and deleting. Put it last. */
  isDanger?: boolean;
  /** "+ New RxRFQ" keeps its icon on a PC. */
  hasIcon?: boolean;
  /**
   * Where it goes on a phone: at the top, in the bar at the bottom, or floating over a
   * list. Main and danger go to the bottom unless told otherwise, the rest to the top.
   */
  onPhone?: "header" | "bar" | "floating";
  /** Why it can't be used yet: "Only a facility admin can award". */
  lockedReason?: string;
  /** For one that has its own place on the other kind of screen. */
  only?: "phone" | "pc";
  /** For one that stays on, such as a bookmark. */
  isOn?: boolean;
}

export interface PageInfo {
  title: string;
  /** Under the title on a phone, beside it on a PC: "5 waiting", "Draft saved". */
  subtitle?: string;
  /** Where the back arrow goes when there is no page to go back to. First in the PC's title. */
  back?: { label: string; href: Href };
  /** A tag after the title, on a PC. */
  status?: ReactNode;
  actions?: PageAction[];
  /** Over the buttons at the bottom of a phone, such as what a quote adds up to. */
  total?: { label: string; value: string };
}

export const toMenuItem = ({ label, icon, onPress, isDanger }: PageAction) => ({ label, icon, onPress, isDanger });

/** The actions for this kind of screen. */
export const actionsFor = (screen: "phone" | "pc", actions: PageAction[] = []) =>
  actions.filter(({ only }) => !only || only === screen);

export const phonePlace = ({ kind, onPhone }: PageAction) =>
  onPhone ?? (kind === "main" || kind === "danger" ? "bar" : "header");
