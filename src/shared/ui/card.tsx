import type { ReactNode } from "react";
import { Tappable, type TapProps } from "./tappable";

interface CardProps extends TapProps {
  label?: string;
  className?: string;
  children: ReactNode;
}

/** The soft card phones have always had. On a PC it is white with a thin line. */
export function Card({ isSelected, className = "p-3.5 web:md:p-4", children, ...tap }: CardProps) {
  return (
    <Tappable
      {...tap}
      isSelected={isSelected}
      className={`rounded-2xl bg-card web:md:rounded-xl ${isSelected ? "-m-px border-2 border-primary" : "border border-line"} ${className}`}
      tapClassName={isSelected ? "" : "hover:border-faint active:bg-sunken"}
    >
      {children}
    </Tappable>
  );
}
