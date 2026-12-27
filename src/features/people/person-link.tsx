import type { ReactNode } from "react";
import { Pressable } from "react-native";
import { openPerson } from "./open-person";

interface PersonLinkProps {
  id: string;
  name: string;
  className?: string;
  children: ReactNode;
}

/** Someone's picture or name. Pressing it opens their profile over the page. */
export function PersonLink({ id, name, className = "", children }: PersonLinkProps) {
  return (
    <Pressable
      role="button"
      aria-label={`About ${name}`}
      onPress={() => openPerson(id)}
      className={`rounded-lg hover:opacity-80 active:opacity-70 ${className}`}
    >
      {children}
    </Pressable>
  );
}
