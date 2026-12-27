import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import type { StoreFile } from "@/features/media/pick-media";
import { toAppError } from "@/lib/app-error";
import { storePrivate, type Owner } from "@/lib/private-files";
import { toast } from "@/shared/hooks/use-toast";
import { newId } from "@/shared/utils/new-id";
import { askForChange } from "./api";
import { changesOf, CHECKED_FIELDS, problemsOf, type Values } from "./fields";
import type { SupportingDocument } from "./types/profile-update.types";

interface AskChangeOptions {
  /** What the change is about. */
  owner: Owner;
  now: Values;
  /** For one that no admin has checked yet: it is saved straight away, without a request. */
  onSave?: (changes: Values) => Promise<unknown>;
}

/** One request being filled in, for a person, a facility or an organization. */
export function useAskChange({ owner, now, onSave }: AskChangeOptions) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  // The same for every try, so that it can't arrive twice.
  const [id] = useState(newId);
  const [values, setValues] = useState(now);
  const [documents, setDocuments] = useState<SupportingDocument[]>([]);
  const [problems, setProblems] = useState<Values>({});
  const [isSent, setIsSent] = useState(false);
  const fields = CHECKED_FIELDS[owner.type];
  const changes = changesOf(now, values);

  const store: StoreFile = async (uri, fileName) => {
    try {
      const place = await storePrivate("profile-update-documents", owner, uri, fileName);
      setDocuments((before) => [...before, { name: fileName, uri: place }]);
      setProblems(({ document: _, ...rest }) => rest);
      return { ok: true, url: place };
    } catch (error) {
      return { ok: false, error: toAppError(error).detail };
    }
  };

  /** True when it was sent. */
  const send = async (): Promise<boolean> => {
    const found = problemsOf(fields, changes, onSave ? undefined : documents.length);
    setProblems(found);
    if (found.all) toast.info(found.all);
    else if (Object.keys(found).length) toast.error("Look at what is in red");
    if (Object.keys(found).length) return false;
    try {
      if (onSave) await onSave(changes);
      else await askForChange(client, { id, owner, userId, now, changes, documents });
    } catch (error) {
      toast.error(`${onSave ? "Not saved" : "Not sent"}. ${toAppError(error).message}`);
      return false;
    }
    setIsSent(true);
    toast.success(onSave ? "Saved" : "Sent. You hear from us once an admin has looked at it.");
    return true;
  };

  return {
    isFree: !!onSave,
    fields,
    now,
    values,
    changes,
    documents,
    problems,
    isUnsent: !isSent && (Object.keys(changes).length > 0 || documents.length > 0),
    change: (key: string, value: string) => {
      setValues((before) => ({ ...before, [key]: value }));
      setProblems(({ [key]: _, ...rest }) => rest);
    },
    store,
    removeDocument: (place: string) => setDocuments((before) => before.filter(({ uri }) => uri !== place)),
    send,
  };
}

export type AskChange = ReturnType<typeof useAskChange>;
