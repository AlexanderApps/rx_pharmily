import type { QueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import type { FaqItem } from "@/features/help/api";
import { addRow, changeRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

export const NEW = "new";

export const answerHref = (id?: string) => `/admin/answers/record${id ? `?id=${id}` : ""}` as Href;

const toRow = ({ question, answer, category }: FaqItem) => ({ question: question.trim(), answer: answer.trim(), category: category.trim() });

export const addAnswer = (item: FaqItem) => addRow("faq_items", "add answer", { id: item.id, ...toRow(item) });

export const changeAnswer = (item: FaqItem) => changeRow("faq_items", "change answer", item.id, toRow(item));

export const deleteAnswer = (id: string) => run("delete answer", supabase.from("faq_items").delete().eq("id", id));

export const refreshAnswers = (client: QueryClient) => client.invalidateQueries({ queryKey: ["faq"] });

/** The questions under their groups, in the order they come. */
export function groupAnswers(items: FaqItem[]): { title: string; items: FaqItem[] }[] {
  const groups = new Map<string, FaqItem[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return [...groups].map(([title, inGroup]) => ({ title, items: inGroup }));
}
