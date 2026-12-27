import { useQueryClient } from "@tanstack/react-query";
import { SEPARATOR, toPlaceRow, type Values } from "@/features/profile-updates/fields";
import { toAppError } from "@/lib/app-error";
import { changeRow } from "@/lib/change-rows";
import { toast } from "@/shared/hooks/use-toast";
import { placeKeys, refreshPlaces, TABLES, type Place } from "./place";

/** What an admin checks, for the form that changes it. */
export const placeValues = (place: Place): Values => ({
  name: place.name,
  type: [...place.types].sort().join(SEPARATOR),
  registrationNumber: place.registrationNumber,
  region: place.region,
  location: place.location,
  address: place.address,
  phone: place.phone,
  email: place.email,
});

/** Changes to a facility or organization, by whoever runs it. */
export function useChangePlace({ kind, id }: Pick<Place, "kind" | "id">) {
  const client = useQueryClient();
  const save = (label: string, values: Record<string, unknown>) => changeRow(TABLES[kind], label, id, values);
  const show = (part: Partial<Place>) =>
    client.setQueryData<Place>(placeKeys.one(kind, id), (before) => before && { ...before, ...part });

  return {
    /** Name, type and the like, as long as no admin has checked them. */
    saveDetails: async (changes: Values) => {
      await save(`${kind} details`, toPlaceRow(kind, changes));
      await refreshPlaces(client);
    },
    save: async (label: string, values: Record<string, unknown>) => {
      await save(label, values);
      await refreshPlaces(client);
    },
    /** Applies straight away, and goes back when it couldn't be saved. */
    toggle: async (name: "showEmail" | "showPhone", isOn: boolean) => {
      await client.cancelQueries({ queryKey: placeKeys.one(kind, id), exact: true });
      show({ [name]: isOn });
      try {
        await save(`${kind} switch`, { [name === "showEmail" ? "public_show_email" : "public_show_phone"]: isOn });
      } catch (error) {
        show({ [name]: !isOn });
        toast.error(`Not changed. ${toAppError(error).message}`);
      }
    },
  };
}
