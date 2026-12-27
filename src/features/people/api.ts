import { useQuery } from "@tanstack/react-query";
import { AppError } from "@/lib/app-error";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

/** What someone shows to everyone who is signed in. */
export interface Person {
  id: string;
  name: string;
  /** With "Dr." or "Mrs." in front, for the ones who gave it. */
  fullName: string;
  profession: string | null;
  isVerified: boolean;
  color: string | null;
  imageUrl: string | null;
  bio: string;
  region: string | null;
  /** Null when they keep it to themselves, or have none. */
  email: string | null;
  phone: string | null;
  isSuperintendent: boolean;
  rating: number;
  ratingCount: number;
}

interface CardRow {
  id: string;
  full_name: string;
  title: string | null;
  profession: string | null;
  kyc_status: string;
  avatar_color: string | null;
  email: string | null;
  phone: string | null;
  public_show_email: boolean;
  public_show_phone: boolean;
  avg_rating: number | string | null;
  rating_count: number | null;
}

interface OpenRow {
  avatar_url: string | null;
  bio: string | null;
  region: string | null;
  is_available_as_superintendent: boolean | null;
}

/** The server also gives someone their own email and phone. Here they see what others see. */
export const toPerson = (card: CardRow, open: OpenRow | null): Person => ({
  id: card.id,
  name: card.full_name,
  fullName: card.title && card.title !== "Other" ? `${card.title.replace(/ \(.*/, "")} ${card.full_name}` : card.full_name,
  profession: card.profession,
  isVerified: card.kyc_status === "verified",
  color: card.avatar_color,
  imageUrl: open?.avatar_url ?? null,
  bio: open?.bio?.trim() ?? "",
  region: open?.region ?? null,
  email: card.public_show_email ? card.email : null,
  phone: card.public_show_phone ? card.phone : null,
  isSuperintendent: !!open?.is_available_as_superintendent,
  rating: Number(card.avg_rating ?? 0),
  ratingCount: card.rating_count ?? 0,
});

export const personKey = (id: string) => ["person", id];

export function usePersonCard(id: string) {
  return useQuery({
    queryKey: personKey(id),
    queryFn: async ({ signal }) => {
      const [cards, open] = await Promise.all([
        run<CardRow[]>("person", supabase.rpc("profile_card", { p_user_id: id }).abortSignal(signal)),
        run<OpenRow | null>(
          "about the person",
          supabase
            .from("profiles")
            .select("avatar_url, bio, region, is_available_as_superintendent")
            .eq("id", id)
            .abortSignal(signal)
            .maybeSingle(),
        ),
      ]);
      if (!cards?.[0]) throw new AppError("not-found", "person: no such profile");
      return toPerson(cards[0], open);
    },
  });
}
