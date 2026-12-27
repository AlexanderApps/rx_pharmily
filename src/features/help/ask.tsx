import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { confirm } from "@/shared/hooks/use-confirm";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { askedHref } from "./api";
import { useAdviceForm, useQuestionForm, useReportForm, type AskForm } from "./ask-forms";
import { ASKED, ASKED_TYPES, type AskedType } from "./words";

const LEAVE = {
  title: "Leave without sending?",
  message: "What you wrote is lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

export const askedType = (text: string | undefined): AskedType | undefined => ASKED_TYPES.find((type) => type === text);

interface FrameProps {
  type: AskedType;
  form: AskForm;
}

interface DialogProps {
  /** Nothing while it is closed. */
  type: AskedType | undefined;
  onClose: () => void;
}

export function AskDialog({ type, onClose }: DialogProps) {
  if (type === "question") return <QuestionDialog onClose={onClose} />;
  if (type === "advice") return <AdviceDialog onClose={onClose} />;
  if (type === "report") return <ReportDialog onClose={onClose} />;
  return null;
}

const QuestionDialog = ({ onClose }: { onClose: () => void }) => <Dialog type="question" form={useQuestionForm()} onClose={onClose} />;
const AdviceDialog = ({ onClose }: { onClose: () => void }) => <Dialog type="advice" form={useAdviceForm()} onClose={onClose} />;
const ReportDialog = ({ onClose }: { onClose: () => void }) => <Dialog type="report" form={useReportForm()} onClose={onClose} />;

function Dialog({ type, form: { fields, sendLabel, hasContent, send }, onClose }: FrameProps & { onClose: () => void }) {
  const close = async () => {
    if (!hasContent || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  const sendIt = async () => {
    const id = await send();
    if (!id) return;
    // The page under it stays where it is, so it would keep the dialog open.
    onClose();
    router.push(askedHref(type, id));
  };
  return (
    <Sheet
      title={ASKED[type].title}
      isOpen
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label={sendLabel ? "Cancel" : "Close"} onPress={close} />
          {sendLabel ? <Button isWide="phone" label={sendLabel} busyLabel="Sending" onPress={sendIt} /> : null}
        </>
      }
    >
      <View className="px-5 pb-1 pt-1">{fields}</View>
    </Sheet>
  );
}

/** The same as a page, on a phone: /help/ask?type=advice. */
export function AskScreen() {
  const isPhone = useLayout() === "phone";
  const { type: asked } = useLocalSearchParams<{ type?: string }>();
  const type = askedType(asked) ?? "question";
  if (!isPhone) return <Redirect href={`/help?ask=${type}` as Href} />;
  return (
    <FeatureGate feature="RxHelp" title="RxHelp">
      {type === "advice" ? <AdvicePage /> : type === "report" ? <ReportPage /> : <QuestionPage />}
    </FeatureGate>
  );
}

const QuestionPage = () => <AskPage type="question" form={useQuestionForm()} />;
const AdvicePage = () => <AskPage type="advice" form={useAdviceForm()} />;
const ReportPage = () => <AskPage type="report" form={useReportForm()} />;

function AskPage({ type, form: { fields, sendLabel, hasContent, send } }: FrameProps) {
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: hasContent, ...LEAVE });
  const sendIt = async () => {
    const id = await send();
    if (!id) return;
    allowLeaving();
    router.replace(askedHref(type, id));
  };
  return (
    <Page
      title={ASKED[type].title}
      subtitle="RxHelp"
      back={{ label: "RxHelp", href: "/help" as Href }}
      actions={sendLabel ? [{ label: sendLabel, icon: "send", kind: "main", busyLabel: "Sending", onPress: sendIt }] : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 pb-8">
        {fields}
      </ScrollView>
    </Page>
  );
}
