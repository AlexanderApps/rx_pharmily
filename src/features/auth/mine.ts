import { useMe } from "./me";

/** Whose records count as "mine": this person's, and those of their facilities. */
export interface Mine {
  userId: string;
  facilityIds: string[];
}

export function useMine(): Mine {
  const me = useMe();
  return { userId: me.id, facilityIds: me.facilities.map((facility) => facility.id) };
}

/** Theirs to manage: they made it, or a colleague did. The database lets the same people change it. */
export const isMine = ({ userId, facilityIds }: Mine, createdBy: string, facilityId: string): boolean =>
  createdBy === userId || facilityIds.includes(facilityId);

/** The same as a filter for the database. */
export const mineFilter = ({ userId, facilityIds }: Mine, facilityColumn: string): string =>
  [`created_by.eq.${userId}`, ...(facilityIds.length ? [`${facilityColumn}.in.(${facilityIds.join(",")})`] : [])].join(",");
