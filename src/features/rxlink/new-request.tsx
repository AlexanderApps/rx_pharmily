import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, type Href } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import type { Media } from "@/features/media/media";
import { MediaField } from "@/features/media/media-field";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { keepPhoto, linkHref, refreshLinks, sendLinkRequest } from "./api";
import type { RxLinkImageType } from "./types/rxlink.types";

export const WHAT_TO_SEND = "Send a photo of a prescription or a medicine.";
export const WHAT_WE_DO = "We look for where you can get it.";

const KINDS: { value: RxLinkImageType; label: string }[] = [
  { value: "prescription", label: "A prescription" },
  { value: "medication", label: "A medicine or its box" },
];

const LEAVE = {
  title: "Leave without sending?",
  message: "The photos and what you wrote are lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

function useNewRequest() {
  const { id: userId } = useMe();
  const client = useQueryClient();
  // The same for every try, so that it can't arrive twice.
  const [id] = useState(newId);
  const [kind, setKind] = useState<RxLinkImageType>("prescription");
  const [photos, setPhotos] = useState<Media[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const stored = useRef(new Map<string, string>());

  /** The id once it is sent, or null when something is in the way. */
  const send = async (): Promise<string | null> => {
    if (!photos.length) {
      setError("Add at least one photo.");
      return null;
    }
    try {
      await sendLinkRequest({ id, kind, text, photos }, userId, stored.current);
    } catch (failure) {
      toast.error(`Not everything was sent. Try again. ${toAppError(failure).message}`);
      return null;
    }
    await refreshLinks(client);
    toast.success("Sent. You get a notification when there is an answer.");
    return id;
  };

  return {
    kind,
    setKind,
    photos,
    changePhotos: (change: (before: Media[]) => Media[]) => {
      setPhotos(change);
      setError(null);
    },
    text,
    setText,
    error,
    send,
    hasContent: photos.length > 0 || !!text.trim(),
  };
}

function Fields({ form }: { form: ReturnType<typeof useNewRequest> }) {
  return (
    <View className="gap-4">
      <View className="gap-1.5">
        <Text kind="label" tone="quiet">
          What is in the photos?
        </Text>
        <ChoiceRow label="What is in the photos?" options={KINDS} value={form.kind} onChange={form.setKind} isSmall />
      </View>
      <MediaField
        label="Photos"
        isOptional={false}
        isPhotosOnly
        help="Up to 6. Only you and the admins can open them."
        value={form.photos}
        store={keepPhoto}
        onChange={form.changePhotos}
        error={form.error}
      />
      <TextField
        label="What are you looking for?"
        isOptional
        isLong
        maxLength={1000}
        placeholder="Metformin 850 mg, slow release. Any brand is fine. I need two months."
        value={form.text}
        onChange={form.setText}
      />
    </View>
  );
}

export function NewRequestDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const form = useNewRequest();
  const close = async () => {
    if (!form.hasContent || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  const send = async () => {
    const sent = await form.send();
    if (sent) router.replace(linkHref(sent));
  };
  return (
    <Sheet
      title="New request"
      note={`${WHAT_TO_SEND} ${WHAT_WE_DO}`}
      isOpen={isOpen}
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
          <Button isWide="phone" label="Send request" busyLabel="Sending" onPress={send} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <Fields form={form} />
      </View>
    </Sheet>
  );
}

/** The same as a page, on a phone. */
export function NewRequestScreen() {
  const isPhone = useLayout() === "phone";
  if (!isPhone) return <Redirect href={"/rxlink/record?new=1" as Href} />;
  return (
    <FeatureGate feature="RxLink" title="RxLink">
      <NewPage />
    </FeatureGate>
  );
}

function NewPage() {
  const form = useNewRequest();
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: form.hasContent, ...LEAVE });
  const send = async () => {
    const sent = await form.send();
    if (!sent) return;
    allowLeaving();
    router.replace(linkHref(sent));
  };
  return (
    <Page
      title="New request"
      subtitle="RxLink"
      back={{ label: "RxLink", href: "/rxlink" as Href }}
      actions={[{ label: "Send request", icon: "send", kind: "main", busyLabel: "Sending", onPress: send }]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 pb-8">
        <Fields form={form} />
      </ScrollView>
    </Page>
  );
}
