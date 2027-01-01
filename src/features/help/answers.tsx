import { useState } from "react";
import { Pressable, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { FormSection } from "@/shared/layout/form-page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { FoldRow } from "@/shared/ui/fold-row";
import { Icon } from "@/shared/ui/icon";
import { MenuGroup } from "@/shared/ui/menu-group";
import { Sheet } from "@/shared/ui/sheet";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import type { FaqItem, useFaq } from "./api";
import type { Topic } from "./guide";

const AT_FIRST = 6;

interface AnswersProps {
  /** The ones that fit the search. */
  items: FaqItem[];
  faq: Pick<ReturnType<typeof useFaq>, "data" | "error" | "refetch">;
  isSearching: boolean;
}

/** Questions that show their answer when they are pressed. */
export function Answers({ items, faq, isSearching }: AnswersProps) {
  const isPhone = useLayout() === "phone";
  const [open, setOpen] = useState<string | null>(null);
  const [isAll, setIsAll] = useState(false);
  if (faq.data && !items.length) return null;

  const shown = isAll || isSearching ? items : items.slice(0, AT_FIRST);
  const more = items.length - shown.length;
  const rows = shown.map(({ id, question, answer }) => (
    <View key={id} className="px-3.5 web:md:px-0">
      <FoldRow title={question} text={answer} isOpen={open === id} onToggle={() => setOpen(open === id ? null : id)} />
    </View>
  ));
  const body = faq.data ? (
    <>
      {isPhone ? (
        <MenuGroup title="Questions people ask">{rows}</MenuGroup>
      ) : (
        <View className="-mt-2">
          {rows.map((row, index) => (
            <View key={row.key} className={index ? "border-t border-line" : ""}>
              {row}
            </View>
          ))}
        </View>
      )}
      {more > 0 ? (
        <View className="-ml-3.5 flex-row">
          <Button kind="link" label={`Show ${more} more`} onPress={() => setIsAll(true)} />
        </View>
      ) : null}
    </>
  ) : faq.error ? (
    <ErrorView error={toAppError(faq.error)} onRetry={() => void faq.refetch()} />
  ) : (
    <RowsSkeleton count={4} />
  );
  return isPhone ? <View className="gap-2">{body}</View> : <FormSection title="Questions people ask">{body}</FormSection>;
}

/** A tile for each part of the app. Pressing one says how it works. */
export function GuideTiles({ topics }: { topics: Topic[] }) {
  const isPhone = useLayout() === "phone";
  const [open, setOpen] = useState<Topic | null>(null);
  // It stays while the sheet slides away.
  const [last, setLast] = useState<Topic | null>(null);
  const tiles = (
    <View className="-m-1 flex-row flex-wrap">
      {topics.map((topic) => (
        <View key={topic.id} className="w-1/2 p-1 web:md:w-1/3">
          <Pressable
            role="button"
            aria-label={`How it works: ${topic.label}`}
            onPress={() => {
              setOpen(topic);
              setLast(topic);
            }}
            className="min-h-12 flex-row items-center gap-2.5 rounded-xl border border-line bg-card px-3 hover:bg-sunken active:bg-sunken web:md:min-h-11 web:md:rounded-lg"
          >
            <Icon name={topic.icon} size={20} />
            <Text numberOfLines={1} className="min-w-0 flex-1 font-medium">
              {topic.label}
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
  return (
    <>
      {isPhone ? (
        <View className="gap-2">
          <Text kind="label" tone="quiet" role="heading">
            How RxPharmily works
          </Text>
          {tiles}
        </View>
      ) : (
        <FormSection title="How RxPharmily works">{tiles}</FormSection>
      )}
      <Sheet title={last?.label ?? ""} isOpen={!!open} onClose={() => setOpen(null)}>
        <View role="list" className="gap-3 px-5 pb-3 pt-1">
          {last?.lines.map((line, index) => (
            <View key={index} role="listitem" className="flex-row gap-2.5">
              <View className="mt-[7px] h-1.5 w-1.5 rounded-full bg-primary" />
              <Text tone="quiet" className="min-w-0 flex-1">
                {line}
              </Text>
            </View>
          ))}
        </View>
      </Sheet>
    </>
  );
}
