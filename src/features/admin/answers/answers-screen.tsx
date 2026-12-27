import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { useFaq, type FaqItem } from "@/features/help/api";
import { toAppError } from "@/lib/app-error";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { ADMIN_HUB } from "../pages";
import { answerHref, groupAnswers, NEW } from "./api";
import { useAnswerRecord } from "./use-answer-record";

const LIST = "/admin/answers" as Href;
const TITLE = "Answers in RxHelp";

/** /admin/answers is the list on a phone. /admin/answers/record is one question, with the list beside it on a PC. */
export function AnswersScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!isPhone && !isOnRecord) return <Redirect href={answerHref()} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={LIST} />;
  return <Answers isOnRecord={isOnRecord} />;
}

function Answers({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id: asked } = useLocalSearchParams<{ id?: string }>();
  const { data: items, error, refetch } = useFaq();
  const id = asked ?? (isPhone ? undefined : items?.[0]?.id);
  const record = useAnswerRecord(id, items ?? [], {
    onOpen: (next) => (isPhone ? router.dismissTo(LIST) : router.setParams({ id: next })),
  });
  const failed = error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : null;
  const none = { icon: "help-circle-outline", title: "No questions yet", text: "Add the first one people should find in RxHelp." } as const;
  return (
    <ListAndRecord
      page={{
        title: TITLE,
        back: isPhone && isOnRecord ? { label: TITLE, href: LIST } : ADMIN_HUB,
        actions: [{ label: "New question", icon: "plus", hasIcon: true, kind: "main", onPress: () => router.push(answerHref(NEW)) }],
      }}
      listLabel="Questions"
      list={items?.length ? <Questions items={items} openId={id} /> : items ? <StateView {...none} /> : (failed ?? <RowsSkeleton />)}
      record={record}
      recordState={items ? undefined : (failed ?? <RowsSkeleton />)}
      isOnRecord={isOnRecord}
      nothingPicked={items?.length ? { icon: "help-circle-outline", title: "Pick a question", text: "Change how it is answered, or delete it." } : none}
    />
  );
}

function Questions({ items, openId }: { items: FaqItem[]; openId?: string }) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-4 p-4 web:md:gap-0 web:md:p-0">
      {groupAnswers(items).map(({ title, items: inGroup }) => (
        <View key={title} role="group" aria-label={title}>
          <Text kind="help" tone="quiet" className="pb-1.5 font-semibold web:md:px-4 web:md:pb-1 web:md:pt-3">
            {title}
          </Text>
          <View className="overflow-hidden rounded-2xl border border-line bg-card web:md:rounded-none web:md:border-0 web:md:bg-transparent">
            {inGroup.map((item, index) => {
              const isOpen = item.id === openId;
              return (
                <Tappable
                  key={item.id}
                  href={answerHref(item.id)}
                  isSelected={isOpen}
                  className={`min-h-12 justify-center px-3.5 py-2.5 web:md:min-h-10 web:md:border-b web:md:border-t-0 web:md:border-line web:md:px-4 ${index ? "border-t border-line" : ""} ${isOpen ? "web:md:bg-tint" : ""}`}
                  tapClassName={isOpen ? "active:bg-sunken" : "hover:bg-sunken active:bg-sunken"}
                >
                  <Text className="font-medium" tone={isOpen ? "onTint" : "text"}>
                    {item.question}
                  </Text>
                </Tappable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
