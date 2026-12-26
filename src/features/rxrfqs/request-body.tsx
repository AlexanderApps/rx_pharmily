import { View } from "react-native";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { Cell, HeadCell, TableBox, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { formatDate, formatDateTime } from "@/shared/utils/format-date";
import type { RxRfqItemLine, RxRfqRecord } from "./api";

function Block({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <View className="gap-1">
      <Text kind="strong" role="heading" aria-level={3}>
        {title}
      </Text>
      <Text tone="quiet" selectable>
        {text}
      </Text>
    </View>
  );
}

/** The medicines and what was written about them. The same for everyone who may see the request. */
export function RequestBody({ request }: { request: RxRfqRecord }) {
  return (
    <>
      <Block title="About" text={request.about} />
      <Items items={request.items} />
      <Block title="Terms" text={request.terms} />
      <Block title="Note to suppliers" text={request.note} />
    </>
  );
}

const QUANTITY = { width: 80, isEnd: true };

function Items({ items }: { items: RxRfqItemLine[] }) {
  if (!items.length) return <Block title="Items" text="None yet." />;
  return (
    <View className="gap-2.5">
      <Text kind="strong" role="heading" aria-level={3}>
        Items ({items.length})
      </Text>
      <View className="hidden web:md:flex">
        <TableBox label="Items">
          <TableHead>
            <HeadCell label="Medicine" />
            <HeadCell label="Quantity" {...QUANTITY} />
            <HeadCell label="Unit" width={96} />
            <HeadCell label="Alternatives" width={92} />
          </TableHead>
          {items.map((item, index) => (
            <TableRow key={item.id} isLast={index === items.length - 1}>
              <Cell>
                <View className="min-w-0">
                  <Text>{item.name}</Text>
                  {item.comment ? (
                    <Text kind="help" tone="faint">
                      {item.comment}
                    </Text>
                  ) : null}
                </View>
              </Cell>
              <Cell {...QUANTITY}>{String(item.quantity)}</Cell>
              <Cell width={96}>{item.unit}</Cell>
              <Cell width={92}>{item.allowsAlternatives ? "Yes" : "No"}</Cell>
            </TableRow>
          ))}
        </TableBox>
      </View>
      <View className="rounded-2xl border border-line bg-card px-3.5 web:md:hidden">
        {items.map((item, index) => (
          <View key={item.id} className={`flex-row gap-3 py-3 ${index ? "border-t border-line" : ""}`}>
            <View className="min-w-0 flex-1">
              <Text className="font-semibold">{item.name}</Text>
              <Text kind="help" tone="faint">
                {[item.unit, item.allowsAlternatives ? null : "no alternatives", item.comment].filter(Boolean).join(", ")}
              </Text>
            </View>
            <Text className="font-semibold tabular-nums">{String(item.quantity)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The facts beside the record. Who can see it is only for the people who asked. */
export function RequestFacts({ request, isMine }: { request: RxRfqRecord; isMine: boolean }) {
  const details: Detail[] = [
    { icon: "clock-outline", label: "Quotes due", value: formatDateTime(request.deadline) },
    { icon: "truck-outline", label: "Delivery", value: formatDate(request.deliveryDate) },
    {
      icon: "shield-check-outline",
      label: "Shelf life",
      value: request.minShelfLifeMonths
        ? `${request.minShelfLifeMonths} months${request.isShelfLifeStrict ? ", no less" : " or more"}`
        : "",
    },
    { icon: "cash", label: "Currency", value: request.currency },
    { icon: "swap-horizontal", label: "Incoterms", value: request.incoterms },
    ...(request.categories.length
      ? [{ icon: "tag-outline" as const, label: "Category", value: request.categories.join(", ") }]
      : []),
    ...(isMine
      ? [
          {
            icon: "eye-outline" as const,
            label: "Shown to",
            value:
              request.scope === "All" ? "Every supplier" : request.rules.map((rule) => rule.value).join(", ") || "Nobody yet",
          },
        ]
      : []),
  ];
  return <DetailRows details={details} />;
}
