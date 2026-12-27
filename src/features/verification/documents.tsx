import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { toast } from "@/shared/hooks/use-toast";
import { FormSection } from "@/shared/layout/form-page";
import { Banner } from "@/shared/ui/banner";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { AddPhoto } from "@/features/media/add-photo";
import { addDocument, DOCUMENT_TYPES, documentName, KYC_BUCKET, removeDocument, useDocuments, type KycPhoto } from "./api";
import { DocumentRow } from "@/features/media/document-row";

interface DocumentsProps {
  owner: Owner;
  canChange: boolean;
  title?: string;
}

/** The papers of a person, facility or organization. They can only change while no admin has them. */
export function Documents({ owner, canChange, title = "Your documents" }: DocumentsProps) {
  const client = useQueryClient();
  const { data: documents, error, refetch } = useDocuments(owner);
  const types = DOCUMENT_TYPES[owner.type];
  const [type, setType] = useState(types[0]);

  const remove = async (document: KycPhoto) => {
    try {
      await removeDocument(client, owner, document);
    } catch (failure) {
      toast.error(`Not removed. ${toAppError(failure).message}`);
    }
  };

  return (
    <FormSection title={title}>
      {canChange ? (
        <>
          <View className="gap-2">
            <Text kind="label" tone="quiet">
              What are you adding?
            </Text>
            <ChoiceRow
              label="What are you adding?"
              options={types.map((value) => ({ value, label: documentName(value) }))}
              value={type}
              onChange={setType}
              isSmall
              isFitted
            />
          </View>
          <AddPhoto
            label={type === "Other" ? "Add a photo of the document" : `Add a photo of your ${lower(documentName(type))}`}
            store={addDocument(client, owner, type)}
          />
        </>
      ) : null}
      {documents ? (
        documents.length ? (
          <View className="-my-1.5">
            {documents.map((document) => (
              <DocumentRow
                key={document.id}
                bucket={KYC_BUCKET}
                place={document.place}
                title={documentName(document.type)}
                note={`Added ${formatShortDate(document.addedAt)}`}
                onRemove={canChange ? () => remove(document) : undefined}
              />
            ))}
          </View>
        ) : (
          <Text tone="faint">Nothing added yet.</Text>
        )
      ) : error ? (
        <Banner
          tone="red"
          icon="alert-circle-outline"
          title="Your documents didn't load."
          action={{ label: "Try again", onPress: () => void refetch() }}
        />
      ) : (
        <RowsSkeleton count={2} />
      )}
    </FormSection>
  );
}

/** "government ID", and not "government id". */
const lower = (name: string) => name[0].toLowerCase() + name.slice(1);
