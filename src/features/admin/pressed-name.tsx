import { PersonLink } from "@/features/people/person-link";
import { Text } from "@/shared/ui/text";

/** Who it is from, among the facts. Pressing the name opens their profile. */
export const PressedName = ({ id, name }: { id: string; name: string }) => (
  <PersonLink id={id} name={name}>
    <Text tone="primary" numberOfLines={2} className="text-right font-semibold web:md:text-label">
      {name}
    </Text>
  </PersonLink>
);
