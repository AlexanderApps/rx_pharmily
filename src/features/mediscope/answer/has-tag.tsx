import { Tag } from "@/shared/ui/tag";
import type { MediscopeAvailability } from "../types/mediscope.types";

export const HasTag = ({ availability }: { availability: MediscopeAvailability }) =>
  availability === "full" ? (
    <Tag label="Has all of it" tone="green" icon="check-circle-outline" />
  ) : (
    <Tag label="Has some of it" tone="amber" icon="circle-half-full" />
  );
