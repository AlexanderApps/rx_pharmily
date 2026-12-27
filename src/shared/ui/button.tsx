import { ActivityIndicator, Pressable, View } from "react-native";
import type { ColorName } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/use-theme";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { usePress, type PressAction } from "./use-press";

export type ButtonKind = "main" | "outline" | "tint" | "plain" | "link" | "danger" | "delete";

const KINDS: Record<ButtonKind, { box: string; tone: "onPrimary" | "text" | "onTint" | "quiet" | "primary" | "red" | "white" }> = {
  main: { box: "bg-primary hover:bg-primaryHover active:bg-primaryPress", tone: "onPrimary" },
  outline: { box: "border border-strong bg-page web:md:bg-surface hover:bg-sunken active:bg-press", tone: "text" },
  tint: { box: "bg-tint hover:bg-tintHover active:bg-tintPress", tone: "onTint" },
  plain: { box: "hover:bg-sunken active:bg-press", tone: "quiet" },
  link: { box: "hover:bg-sunken active:bg-press", tone: "primary" },
  danger: { box: "border border-strong bg-page web:md:bg-surface hover:bg-redTint active:bg-redPress", tone: "red" },
  delete: { box: "bg-redSolid hover:bg-redSolidPress active:bg-redSolidPress", tone: "white" },
};

export interface ButtonProps {
  label: string;
  /** May return a promise. The button shows it is busy until that finishes. */
  onPress?: PressAction;
  /**
   * One "main" per screen. Tint is for adding things, link for going on from a heading, danger for reject and delete, and
   * "delete" only for the last step, in the question that asks if you are sure.
   */
  kind?: ButtonKind;
  icon?: IconName;
  /** Shown while busy, for example "Saving". */
  busyLabel?: string;
  isBusy?: boolean;
  isDisabled?: boolean;
  /** Fills the space it is given, as the main button at the bottom of a phone does. */
  isWide?: boolean | "phone";
}

export function Button({
  label,
  onPress,
  kind = "main",
  icon,
  busyLabel,
  isBusy,
  isDisabled = false,
  isWide = false,
}: ButtonProps) {
  const { colors } = useTheme();
  const { isRunning, press } = usePress(onPress);
  const busy = isBusy || isRunning;
  const { box, tone } = KINDS[kind];
  const ink: ColorName = isDisabled ? "faint" : tone;
  const off = kind === "plain" || kind === "link" ? "" : "bg-sunken";

  return (
    <Pressable
      role="button"
      aria-busy={busy}
      aria-disabled={isDisabled}
      disabled={isDisabled || busy}
      onPress={press}
      className={`min-h-12 flex-row items-center justify-center gap-1.5 rounded-xl px-4 py-1.5 web:md:min-h-9 web:md:rounded-lg web:md:px-3.5 ${isDisabled ? off : box} ${isWide ? "flex-1" : ""} ${isWide === "phone" ? "web:md:flex-none" : ""}`}
    >
      {busy ? (
        <ActivityIndicator size={18} color={colors[ink]} />
      ) : icon ? (
        <Icon name={icon} size={18} tone={ink} />
      ) : null}
      <Text kind="button" tone={isDisabled ? "faint" : tone} numberOfLines={1}>
        {busy ? (busyLabel ?? label) : label}
      </Text>
    </Pressable>
  );
}

/** The round-cornered button that floats over a list on a phone. */
export function FloatingButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return (
    <View className="rounded-2xl bg-primary shadow-pop">
      <Pressable
        role="button"
        onPress={onPress}
        className="min-h-[54px] flex-row items-center gap-2 rounded-2xl pl-4 pr-5 hover:bg-primaryHover active:bg-primaryPress"
      >
        <Icon name={icon} size={22} tone="onPrimary" />
        <Text kind="button" tone="onPrimary">
          {label}
        </Text>
      </Pressable>
    </View>
  );
}
