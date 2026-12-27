import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, FloatingButton } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { Text } from "@/shared/ui/text";
import type { PageAction, PageInfo } from "./page-info";

/** The page's main buttons, within reach of a thumb. Nothing at all when there are none. */
export function PhoneBar({ actions, total }: { actions: PageAction[]; total?: PageInfo["total"] }) {
  const insets = useSafeAreaInsets();
  if (!actions.length) return null;
  const locked = actions.find((action) => action.lockedReason)?.lockedReason;
  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      className="gap-2.5 border-t border-line bg-page px-4 pt-3"
    >
      {total ? (
        <View className="flex-row items-baseline justify-between gap-3">
          <Text tone="quiet" className="shrink">
            {total.label}
          </Text>
          <Text aria-live="polite" className="!text-[18px] font-bold !leading-6 tabular-nums">
            {total.value}
          </Text>
        </View>
      ) : null}
      {locked ? (
        <View className="flex-row items-center gap-1.5">
          <Icon name="lock-outline" size={16} />
          <Text kind="help" tone="quiet" className="shrink">
            {locked}
          </Text>
        </View>
      ) : null}
      <View className="flex-row items-center gap-2.5">
        {actions.map(({ label, icon, kind = "outline", busyLabel, onPress, lockedReason, isOn }) =>
          kind === "icon" ? (
            <IconButton key={label} icon={icon} label={label} onPress={onPress} isOn={isOn} isFilled />
          ) : (
            <Button
              key={label}
              kind={kind === "menu" ? "outline" : kind}
              isWide
              label={label}
              busyLabel={busyLabel}
              onPress={onPress}
              isDisabled={!!lockedReason}
            />
          ),
        )}
      </View>
    </View>
  );
}

/** A field that stays at the bottom of a phone, such as for a comment or a message. */
export function PhoneFoot({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingBottom: Math.max(insets.bottom, 12) }} className="border-t border-line bg-page px-3 pt-2.5">
      {children}
    </View>
  );
}

export function PhoneFloatingButton({ action }: { action: PageAction }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ bottom: insets.bottom + 16 }} className="absolute right-4">
      <FloatingButton label={action.label} icon={action.icon} onPress={() => void action.onPress()} />
    </View>
  );
}
