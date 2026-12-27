import { useState } from "react";
import { View } from "react-native";
import { OtherScreen } from "@/features/account/other-screen";
import { moneyText } from "@/features/ads/plans";
import { useMe } from "@/features/auth/me";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { useLayout } from "@/shared/layout/use-layout";
import { WorkTable } from "@/shared/layout/work-table";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ListEnd } from "@/shared/ui/list-end";
import { SearchField } from "@/shared/ui/search-field";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Cell, HeadCell, TableBox, TableHead, type CellSize } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { firstNameOf, formatAmount } from "@/shared/utils/format";
import { whenLabel } from "@/shared/utils/format-date";
import { ADMIN_HUB } from "../pages";
import { fetchPayments, paymentAdminKeys, type PaymentItem, type PaymentView } from "./api";
import { PaidSheet } from "./paid-sheet";

const VIEWS: { value: PaymentView; label: string }[] = [
  { value: "pending", label: "Waiting" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

/** Mobile money that a superadmin looks up by hand. */
export function PaymentsScreen() {
  const { isSuperadmin } = useMe();
  return isSuperadmin ? <Payments /> : <OtherScreen />;
}

function Payments() {
  const isPhone = useLayout() === "phone";
  const [view, setView] = useState<PaymentView>("pending");
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState<PaymentItem | null>(null);
  const text = useDebounced(typed.trim(), 300);
  const list = usePagedList(paymentAdminKeys.list(view, text), (cursor, signal) => fetchPayments(view, text, cursor, signal));
  const { items, isLoading, error } = list;
  return (
    <WorkTable
      page={{
        title: "Payments",
        subtitle: view === "pending" && items.length && !text ? `${items.length} waiting` : undefined,
        back: ADMIN_HUB,
      }}
      tools={
        <>
          <ViewTabs label="Show" views={VIEWS} value={view} onChange={setView} />
          <View className="web:md:w-[320px]">
            <SearchField label="Search a reference or name" value={typed} onChange={setTyped} />
          </View>
        </>
      }
    >
      {items.length ? (
        <>
          {isPhone ? (
            <View className="gap-2.5">
              {items.map((item) => (
                <PaymentCard key={item.id} payment={item} onMark={() => setOpen(item)} />
              ))}
            </View>
          ) : (
            <PaymentTable payments={items} onMark={setOpen} />
          )}
          <ListEnd list={list} count={items.length} />
          <Text kind="help" tone="faint">
            Look up the reference in your mobile money account first. An ad goes to review as soon as its payment is marked as paid.
          </Text>
        </>
      ) : isLoading ? (
        <RowsSkeleton />
      ) : error ? (
        <ErrorView error={error} onRetry={list.refresh} />
      ) : text ? (
        <StateView icon="file-search-outline" title="Nothing found" text="Try the reference, or the name of whoever paid." />
      ) : view === "pending" ? (
        <StateView icon="check-all" tone="blue" title="Nothing is waiting" text="Payments for ads show here until you look them up." />
      ) : (
        <StateView icon="cash-clock" title="No payments here" text="Payments for ads show here." />
      )}
      {open ? <PaidSheet key={open.id} payment={open} onClose={() => setOpen(null)} /> : null}
    </WorkTable>
  );
}

const SIZES = {
  reference: { grow: 1.1 },
  from: { grow: 1.4 },
  what: { grow: 1.2 },
  amount: { width: 96, isEnd: true },
  started: { grow: 1 },
  status: { width: 100 },
  last: { width: 126, isEnd: true },
} satisfies Record<string, CellSize>;

function PaymentTable({ payments, onMark }: { payments: PaymentItem[]; onMark: (payment: PaymentItem) => void }) {
  // A tablet has no room for all of it, so some stand under each other.
  const isTight = useLayout() === "tablet";
  return (
    <TableBox label="Payments">
      <TableHead>
        <HeadCell label="Reference" {...SIZES.reference} />
        <HeadCell label="From" {...SIZES.from} />
        {isTight ? null : <HeadCell label="For" {...SIZES.what} />}
        <HeadCell {...SIZES.amount}>
          <Text kind="small" tone="faint" className="pr-3 font-medium">
            GHS
          </Text>
        </HeadCell>
        {isTight ? null : <HeadCell label="Started" {...SIZES.started} />}
        <HeadCell label="Status" {...SIZES.status} />
        <HeadCell label="" {...SIZES.last} />
      </TableHead>
      {payments.map((payment, index) => (
        <View
          key={payment.id}
          role="row"
          aria-label={payment.reference}
          className={`min-h-[44px] flex-row items-center gap-3 px-4 py-1.5 ${index < payments.length - 1 ? "border-b border-line" : ""}`}
        >
          <Cell {...SIZES.reference}>
            <Text kind="strong" selectable numberOfLines={1}>
              {payment.reference}
            </Text>
            {isTight ? <Under text={whenLabel(payment.createdAt)} /> : null}
          </Cell>
          <Cell {...SIZES.from}>
            <Text numberOfLines={2}>{payment.person}</Text>
            {isTight ? <Under text={payment.what} /> : null}
          </Cell>
          {isTight ? null : <Cell {...SIZES.what}>{payment.what}</Cell>}
          <Cell {...SIZES.amount}>
            <Text kind="strong" className="pr-3 tabular-nums">
              {formatAmount(payment.paid ?? payment.toPay)}
            </Text>
          </Cell>
          {isTight ? null : <Cell {...SIZES.started}>{whenLabel(payment.createdAt)}</Cell>}
          <Cell {...SIZES.status}>
            <StatusTag of="payment" value={payment.status} />
          </Cell>
          <Cell {...SIZES.last}>
            {payment.status === "pending" ? (
              <Button kind="tint" label="Mark as paid" onPress={() => onMark(payment)} />
            ) : payment.by ? (
              <Text kind="help" tone="faint" numberOfLines={1}>
                by {firstNameOf(payment.by)}
              </Text>
            ) : null}
          </Cell>
        </View>
      ))}
    </TableBox>
  );
}

const Under = ({ text }: { text: string }) => (
  <Text kind="help" tone="faint" numberOfLines={1}>
    {text}
  </Text>
);

function PaymentCard({ payment, onMark }: { payment: PaymentItem; onMark: () => void }) {
  const { reference, createdAt, status, person, toPay, paid, currency, what, by } = payment;
  return (
    <Card>
      <View className="flex-row items-center gap-2 pb-1">
        <Text kind="help" tone="faint" numberOfLines={1} selectable className="mr-auto shrink">
          {reference} · {whenLabel(createdAt)}
        </Text>
        <StatusTag of="payment" value={status} />
      </View>
      <View className="flex-row items-start gap-3">
        <Text kind="strong" className="min-w-0 flex-1 !text-[16px]">
          {person}
        </Text>
        <Text kind="strong" className="!text-[16px] tabular-nums">
          {moneyText(paid ?? toPay, currency)}
        </Text>
      </View>
      <Text kind="help" tone="quiet">
        {[what, by ? `by ${firstNameOf(by)}` : null].filter(Boolean).join(", ")}
      </Text>
      {status === "pending" ? (
        <View className="pt-3">
          <Button kind="tint" label="Mark as paid" onPress={onMark} />
        </View>
      ) : null}
    </Card>
  );
}
