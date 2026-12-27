import { planText } from "@/features/ads/plans";
import type { TransactionStatus } from "@/features/payments/types/payments.types";
import { changeRow } from "@/lib/change-rows";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";

export type PaymentView = TransactionStatus | "all";

export interface PaymentItem {
  id: string;
  reference: string;
  status: TransactionStatus;
  toPay: number;
  /** What arrived. */
  paid: number | null;
  currency: string;
  person: string;
  /** The ad it pays for, and for how long. */
  what: string;
  ad: string | null;
  createdAt: string;
  /** Who marked it as paid, or cancelled it. */
  by: string | null;
}

interface PaymentRow {
  id: string;
  reference: string;
  status: TransactionStatus;
  amount_due: number | string;
  amount_paid: number | string | null;
  currency: string;
  created_at: string;
  payer: { full_name: string } | null;
  reviewer: { full_name: string } | null;
  ads: { title: string; plan_duration_days: number }[];
}

export const paymentAdminKeys = { list: (view: PaymentView, text: string) => ["admin", "payments", view, text] };

export function toPayment(row: PaymentRow): PaymentItem {
  const ad = row.ads[0];
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    toPay: Number(row.amount_due),
    paid: row.amount_paid === null ? null : Number(row.amount_paid),
    currency: row.currency,
    person: row.payer?.full_name ?? "Someone",
    what: ad ? planText(ad.plan_duration_days) : "Not known",
    ad: ad?.title ?? null,
    createdAt: row.created_at,
    by: row.reviewer?.full_name ?? null,
  };
}

const COLUMNS =
  "id, reference, status, amount_due, amount_paid, currency, created_at, payer:profiles!initiated_by(full_name), reviewer:profiles!reviewed_by(full_name), ads!payment_id(title, plan_duration_days)";

const MOST_PEOPLE = 50;
const MOST_WAITING = 200;

export async function fetchPayments(view: PaymentView, text: string, cursor: Cursor | null, signal: AbortSignal): Promise<Page<PaymentItem>> {
  let query = supabase.from("payments").select(COLUMNS);
  if (view !== "all") query = query.eq("status", view);
  const pattern = searchPattern(text);
  if (pattern) {
    // The names are in another table, so whoever matches is looked up first.
    const people = await run<{ id: string }[]>(
      "people who paid",
      supabase.from("profiles").select("id").ilike("full_name", pattern).limit(MOST_PEOPLE).abortSignal(signal),
    );
    query = query.or([`reference.ilike."${pattern}"`, ...(people.length ? [`initiated_by.in.(${people.map(({ id }) => id).join(",")})`] : [])].join(","));
  }
  const isWaiting = view === "pending";
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<PaymentRow[]>(
    "payments",
    query
      .order("created_at", { ascending: isWaiting })
      .order("id", { ascending: isWaiting })
      .limit(isWaiting ? MOST_WAITING : PAGE_SIZE + 1)
      .abortSignal(signal)
      .overrideTypes<PaymentRow[], { merge: false }>(),
  );
  return isWaiting ? { items: rows.map(toPayment), next: null } : toPage(rows, toPayment);
}

export const markPaid = (id: string, amount: number, reviewerId: string) =>
  changeRow("payments", "mark as paid", id, { status: "paid", amount_paid: amount, paid_at: new Date().toISOString(), reviewed_by: reviewerId }, ["pending"]);

export const cancelPayment = (id: string, reviewerId: string) =>
  changeRow("payments", "cancel payment", id, { status: "cancelled", reviewed_by: reviewerId }, ["pending"]);
