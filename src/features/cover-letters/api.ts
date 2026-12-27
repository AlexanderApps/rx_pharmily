import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

export interface CoverLetter {
  id: string;
  title: string;
  body: string;
  changedAt: string;
}

interface LetterRow {
  id: string;
  title: string;
  body: string;
  updated_at: string;
}

export const LONGEST_LETTER = 2000;

const KEY = "cover-letters";

/** The letters this person keeps, the last changed first. Only they can see them. */
export function useCoverLetters() {
  const { id: userId } = useMe();
  return useQuery({
    queryKey: [KEY, userId],
    queryFn: async ({ signal }) => {
      const rows = await run<LetterRow[]>(
        "cover letters",
        supabase
          .from("cover_letter_templates")
          .select("id, title, body, updated_at")
          .eq("user_id", userId)
          .order("updated_at", { ascending: false })
          .abortSignal(signal),
      );
      return rows.map(({ updated_at, ...letter }): CoverLetter => ({ ...letter, changedAt: updated_at }));
    },
  });
}

export const refreshLetters = (client: QueryClient) => client.invalidateQueries({ queryKey: [KEY] });

export interface LetterText {
  title: string;
  body: string;
}

const trimmed = ({ title, body }: LetterText) => ({ title: title.trim(), body: body.trim() });

export const addLetter = (id: string, userId: string, text: LetterText) =>
  addRow("cover_letter_templates", "new cover letter", { id, user_id: userId, ...trimmed(text) });

export const changeLetter = (id: string, text: LetterText) =>
  changeRow("cover_letter_templates", "cover letter", id, { ...trimmed(text), updated_at: new Date().toISOString() });

export async function removeLetter(id: string): Promise<void> {
  const rows = await run<{ id: string }[]>("remove cover letter", supabase.from("cover_letter_templates").delete().eq("id", id).select("id"));
  if (!rows.length) throw new AppError("not-found", "remove cover letter: no row");
}

/** What a letter says, without the greeting they all start with. */
export function gistOf(body: string): string {
  const lines = body.split("\n").map((line) => line.trim()).filter(Boolean);
  const isGreeting = lines.length > 1 && lines[0].length < 60 && /[,:]$/.test(lines[0]);
  return (isGreeting ? lines.slice(1) : lines).join(" ");
}
