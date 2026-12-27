import { useState } from "react";
import { Pressable, View } from "react-native";
import { StateView } from "@/shared/ui/state-view";
import { Card } from "@/shared/ui/card";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { useArrowKeys } from "@/shared/ui/use-arrow-keys";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatCurrency } from "@/shared/utils/format";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { HasTag } from "./answer/has-tag";
import { inOrder, type Answer, type AnswerOrder, type SearchRecord } from "./api";

interface AnswersReceivedProps {
  search: SearchRecord;
  answers: Answer[];
  chosenId: string | undefined;
  /** Left out once it can't be marked as found any more. */
  onChoose?: (id: string) => void;
}

/** Who has it, for the people who asked. One of them is chosen, to mark the search as found. */
export function AnswersReceived({ search, answers, chosenId, onChoose }: AnswersReceivedProps) {
  const [order, setOrder] = useState<AnswerOrder>("newest");
  const shown = inOrder(answers, order);
  const item = useArrowKeys(
    shown.map((answer) => answer.id),
    chosenId ?? null,
    (id) => onChoose?.(id),
  );

  return (
    <View className="gap-3">
      <View className="min-h-9 flex-row items-center">
        <Text kind="strong" role="heading" aria-level={3} className="mr-auto">
          {answers.length ? `${answers.length} ${answers.length === 1 ? "answer" : "answers"}` : "Answers"}
        </Text>
        {answers.length > 1 ? (
          <View>
            <ViewTabs
              label="Order"
              views={[
                { value: "newest", label: "Newest" },
                { value: "cheapest", label: "Cheapest" },
              ]}
              value={order}
              onChange={setOrder}
            />
          </View>
        ) : null}
      </View>
      {answers.length ? (
        <View role={onChoose ? "radiogroup" : undefined} aria-label="Answers" className="gap-3">
          {shown.map((answer, index) =>
            onChoose ? (
              <Pressable
                key={answer.id}
                role="radio"
                aria-checked={answer.id === chosenId}
                aria-label={[
                  answer.facilityName,
                  formatCurrency(answer.price, answer.currency),
                  answer.availability === "full" ? "has all of it" : "has some of it",
                  answer.place,
                  answer.note,
                ]
                  .filter(Boolean)
                  .join(", ")}
                onPress={() => onChoose(answer.id)}
                className={`flex-row gap-3 rounded-2xl bg-card p-3.5 web:md:rounded-xl web:md:p-4 ${answer.id === chosenId ? "-m-px border-2 border-primary" : "border border-line hover:border-faint active:bg-sunken"}`}
                {...item(index)}
              >
                <View
                  className={`mt-0.5 h-[18px] w-[18px] items-center justify-center rounded-full border ${answer.id === chosenId ? "border-primary" : "border-faint"}`}
                >
                  {answer.id === chosenId ? <View className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
                </View>
                <AnswerText answer={answer} />
              </Pressable>
            ) : (
              <Card key={answer.id}>
                <AnswerText answer={answer} isFound={answer.id === search.foundAnswerId} />
              </Card>
            ),
          )}
        </View>
      ) : (
        <Card>
          <StateView
            icon="message-reply-text-outline"
            title={search.status === "published" ? "No answers yet" : "No answers"}
            text={
              search.status === "published"
                ? "You get a notification when a pharmacy has it."
                : "Nobody said they had it before it closed."
            }
          />
        </Card>
      )}
    </View>
  );
}

function AnswerText({ answer, isFound = false }: { answer: Answer; isFound?: boolean }) {
  return (
    <View className="min-w-0 flex-1 gap-1">
      <View className="flex-row items-start gap-3">
        <Text kind="strong" className="mr-auto shrink">
          {answer.facilityName}
        </Text>
        <Text kind="strong" className="shrink-0 tabular-nums">
          {formatCurrency(answer.price, answer.currency)}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
        {isFound ? <Tag label="Chosen" tone="green" icon="check-circle-outline" /> : null}
        <HasTag availability={answer.availability} />
        <Text kind="help" tone="faint" className="shrink">
          {[answer.place, timeAgoInText(answer.createdAt)].filter(Boolean).join(" · ")}
        </Text>
      </View>
      {answer.note ? (
        <Text tone="quiet" className="pt-0.5">
          {answer.note}
        </Text>
      ) : null}
    </View>
  );
}
