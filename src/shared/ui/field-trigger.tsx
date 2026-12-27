import type { Ref } from "react";
import { Platform, Pressable, View } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { FieldValue } from "./field";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { webProps, type WebKey } from "./web-props";

interface FieldTriggerProps {
  ref?: Ref<View>;
  label: string;
  value: string;
  /** Before the value: "Facility" */
  lead?: string;
  placeholder?: string;
  icon: IconName;
  hint?: string;
  hasError?: boolean;
  isLocked?: boolean;
  isOpen: boolean;
  panel: "listbox" | "dialog";
  panelId?: string;
  activeId?: string;
  messageId?: string;
  onPress: () => void;
  onKey?: (event: WebKey) => void;
}

/** A field you tap instead of type in. It opens a list or a calendar. */
export function FieldTrigger({ ref, ...props }: FieldTriggerProps) {
  const { colors } = useTheme();
  const { value, isLocked = false, isOpen, hasError } = props;
  const line = isLocked ? "border-line" : hasError ? "border-red" : isOpen ? "border-primary" : "border-strong";
  const ring = Platform.OS !== "web" && isOpen ? { boxShadow: `0 0 0 3px ${colors.primary}33` } : undefined;

  return (
    <Pressable
      ref={ref}
      role="combobox"
      aria-label={`${props.label}, ${value || props.placeholder || "nothing chosen"}`}
      aria-expanded={isOpen}
      accessibilityHint={props.hint}
      disabled={isLocked}
      onPress={props.onPress}
      style={ring}
      className={`min-h-12 min-w-0 flex-row items-center gap-2 rounded-xl border px-3 web:md:min-h-[38px] web:md:rounded-lg ${line} ${isLocked ? "bg-sunken" : "bg-page web:md:bg-surface"}`}
      {...webProps({
        dataSet: isLocked ? {} : { field: "" },
        onKeyDown: props.onKey,
        "aria-haspopup": props.panel,
        "aria-controls": isOpen ? props.panelId : undefined,
        "aria-activedescendant": isOpen ? props.activeId : undefined,
        "aria-describedby": props.messageId,
        "aria-invalid": hasError ? true : undefined,
      })}
    >
      {props.lead ? <Text tone="faint">{props.lead}</Text> : null}
      <FieldValue value={value} placeholder={props.placeholder} />
      <Icon name={isLocked ? "lock-outline" : props.icon} size={18} tone="faint" />
    </Pressable>
  );
}
