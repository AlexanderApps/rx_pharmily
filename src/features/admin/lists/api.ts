import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { addRow, changeRow } from "@/lib/change-rows";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { LISTS, toItem, toRow, type ChoiceList, type ListItem } from "./lists";

const keys = {
  counts: ["admin", "lists", "counts"],
  one: (table: string) => ["admin", "lists", "one", table],
};

export const listHref = (table?: string) => `/admin/lists/record${table ? `?list=${table}` : ""}` as Href;

/** How many are in each list. */
export const useListCounts = () =>
  useQuery({
    queryKey: keys.counts,
    queryFn: async ({ signal }) =>
      Object.fromEntries(
        await Promise.all(
          LISTS.map(async ({ table }) => [table, await runCount(table, supabase.from(table).select("id", { count: "exact", head: true }).abortSignal(signal))] as const),
        ),
      ),
  }).data;

/** Everything in one list, with how often each is used. */
export const useListItems = (list: ChoiceList | undefined) =>
  useQuery({
    queryKey: keys.one(list?.table ?? ""),
    queryFn: async ({ signal }) => {
      const { table, columns } = list!;
      const [rows, uses] = await Promise.all([
        run<Record<string, string | null>[]>(
          table,
          supabase
            .from(table)
            .select(["id", ...columns.map(({ key }) => key)].join(", "))
            .order(columns[0].key)
            .abortSignal(signal)
            .overrideTypes<Record<string, string | null>[], { merge: false }>(),
        ),
        run<unknown>("list uses", supabase.rpc("list_uses", { p_list: table }).abortSignal(signal)) as Promise<{ name: string; uses: number }[]>,
      ]);
      return { items: rows.map((row) => toItem(list!, row)), uses: new Map(uses.map((one) => [one.name, Number(one.uses)])) };
    },
    enabled: !!list,
  });

export const addItem = (list: ChoiceList, item: ListItem) => addRow(list.table, `add to ${list.table}`, { id: item.id, ...toRow(list, item) });

export const changeItem = (list: ChoiceList, item: ListItem) => changeRow(list.table, `change ${list.table}`, item.id, toRow(list, item));

export const removeItem = (list: ChoiceList, id: string) => run(`take out of ${list.table}`, supabase.from(list.table).delete().eq("id", id));

/** The pickers keep these lists for an hour. */
export const refreshPickers = (client: QueryClient) =>
  Promise.all([client.invalidateQueries({ queryKey: ["names"] }), client.invalidateQueries({ queryKey: ["codes"] })]);
