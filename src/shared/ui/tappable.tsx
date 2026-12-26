import { Link, type Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { webProps } from "./web-props";

export interface TapProps {
  /** Where it goes. A real link on the web, so it can be opened in a new tab. */
  href?: Href;
  onPress?: () => void;
  /** The one that is open beside the list. */
  isSelected?: boolean;
}

interface TappableProps extends TapProps {
  label?: string;
  className: string;
  /** Added when it can be tapped. */
  tapClassName?: string;
  children: ReactNode;
}

/** A card or row that may open something. Plain when it has nowhere to go. */
export function Tappable({ href, onPress, isSelected, label, className, tapClassName = "", children }: TappableProps) {
  const current = webProps({ "aria-current": isSelected ? "true" : undefined });
  if (!href && !onPress) return <View className={className}>{children}</View>;

  const target = (
    <Pressable
      role={href ? "link" : "button"}
      aria-label={label}
      onPress={onPress}
      className={`${className} ${tapClassName}`}
      {...current}
    >
      {children}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {target}
    </Link>
  ) : (
    target
  );
}
