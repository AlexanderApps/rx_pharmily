import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { IconButton } from "./icon-button";
import { Text } from "./text";

interface SidePanelProps {
  code: string;
  title: string;
  onClose: () => void;
  /** Small buttons beside the title, such as share and the three dots. */
  tools?: ReactNode;
  /** Its main button. Always in view. */
  footer?: ReactNode;
  children: ReactNode;
}

/** Beside the list on a PC, without covering it. A phone shows the same as a full screen. */
export function SidePanel({ code, title, onClose, tools, footer, children }: SidePanelProps) {
  return (
    <View role="complementary" aria-label={title} className="w-[320px] shrink-0 border-l border-line bg-surface">
      <View className="flex-row items-start gap-2 border-b border-line py-3 pl-5 pr-3">
        <View className="min-w-0 flex-1">
          <Text kind="help" tone="faint">
            {code}
          </Text>
          <Text kind="section" role="heading" aria-level={2}>
            {title}
          </Text>
        </View>
        {tools}
        <IconButton icon="close" label="Close" onPress={onClose} />
      </View>
      <ScrollView key={`${code} ${title}`} className="flex-1" contentContainerClassName="gap-4 px-5 py-3">
        {children}
      </ScrollView>
      {footer ? <View className="border-t border-line px-5 py-3">{footer}</View> : null}
    </View>
  );
}
