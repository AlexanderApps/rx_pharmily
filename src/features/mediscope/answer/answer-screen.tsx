import { router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { toAppError } from "@/lib/app-error";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FormPage } from "@/shared/layout/form-page";
import { Page } from "@/shared/layout/page";
import { goBack } from "@/shared/layout/phone-header";
import { Card } from "@/shared/ui/card";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { timeLeft } from "@/shared/utils/time-left";
import { useAnswers, useSearch, type Answer, type SearchRecord } from "../api";
import { AnswerFields } from "./answer-fields";
import { whyNotAnswer } from "./may-answer";
import { useAnswer } from "./use-answer";

/** /mediscope/answer?id= is "I have this" as a page, for phones. */
export function AnswerScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="MediScope" title="I have this">
      <Load id={id ?? ""} />
    </FeatureGate>
  );
}

const backTo = (id: string) => ({ label: "MediScope", href: (id ? `/mediscope/record?id=${id}` : "/mediscope") as Href });

function Load({ id }: { id: string }) {
  const me = useMe();
  const mine = useMine();
  const search = useSearch(id);
  const answers = useAnswers(id);
  if (search.data && answers.data) {
    const why = isMine(mine, search.data.createdBy, search.data.facilityId)
      ? "This is your own search"
      : whyNotAnswer(me, search.data);
    const sent = answers.data.find((answer) => isMine(mine, answer.createdBy, answer.facilityId));
    if (!why) return <AnswerPage search={search.data} sent={sent} />;
    return (
      <Page title="I have this" back={backTo(id)}>
        <StateView
          icon="lock-outline"
          title={why}
          text="So it can't be answered."
          action={{ label: "Back to the search", kind: "outline", onPress: () => router.replace(backTo(id).href) }}
        />
      </Page>
    );
  }
  const failed = search.error ?? answers.error;
  return (
    <Page title="I have this" back={backTo(id)}>
      {failed || !id ? (
        <ErrorView
          error={toAppError(failed ?? { status: 404 })}
          onRetry={() => {
            void search.refetch();
            void answers.refetch();
          }}
        />
      ) : (
        <RecordSkeleton />
      )}
    </Page>
  );
}

function AnswerPage({ search, sent }: { search: SearchRecord; sent?: Answer }) {
  const back = backTo(search.id);
  const form = useAnswer(search, sent);
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: form.isChanged,
    title: "Leave without sending?",
    message: "What you filled in will be lost.",
    confirmLabel: "Leave",
    cancelLabel: "Keep writing",
  });
  const send = async () => {
    if (!(await form.send())) return;
    allowLeaving();
    goBack(back.href);
  };
  return (
    <FormPage
      page={{
        title: form.isNew ? "I have this" : "Change your answer",
        subtitle: search.product,
        back,
        actions: [
          {
            label: form.isNew ? "Send answer" : "Save changes",
            icon: "send-outline",
            kind: "main",
            busyLabel: form.isNew ? "Sending" : "Saving",
            onPress: send,
          },
        ],
      }}
    >
      <Card>
        <Text kind="strong">{[search.facilityName, search.facilityLocation].filter(Boolean).join(", ")}</Text>
        <Text tone="quiet">{[search.note, timeLeft(search.deadline).title].filter(Boolean).join(" ")}</Text>
      </Card>
      <AnswerFields form={form} />
    </FormPage>
  );
}
