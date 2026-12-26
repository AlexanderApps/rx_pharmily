import { Link, type Href } from "expo-router";
import { Text } from "./text";

/** A blue link inside or under a text. */
export function TextLink({ label, href, isQuiet = false }: { label: string; href: Href; isQuiet?: boolean }) {
  return (
    <Link href={href} className="rounded-sm active:opacity-70 web:hover:underline">
      <Text kind={isQuiet ? "help" : "body"} tone={isQuiet ? "quiet" : "primary"} className={isQuiet ? "" : "font-semibold"}>
        {label}
      </Text>
    </Link>
  );
}
