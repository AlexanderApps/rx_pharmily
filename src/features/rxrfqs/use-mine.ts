import { useMe } from "@/features/auth/me";
import type { Mine } from "./api";

export function useMine(): Mine {
  const me = useMe();
  return { userId: me.id, facilityIds: me.facilities.map((facility) => facility.id) };
}
