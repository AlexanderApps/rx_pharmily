import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { StarsField } from "@/shared/ui/stars";
import { TextField } from "@/shared/ui/text-field";
import { removeRating, saveRating, myRatingKey, useMyRating, type MyRating } from "./api";

interface RateFormProps {
  target: Owner;
  name: string;
  /** What shows their average, to load again afterwards. */
  summaryKey: string[];
  onClose: () => void;
  /** Saved, or given up. */
  onDone: () => void;
}

/** One to five stars, and a few words, for a person, facility or organization. */
export function RateForm({ target, name, summaryKey, onClose, onDone }: RateFormProps) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const { data: before, isPending, error, refetch } = useMyRating(target);
  const [changes, setChanges] = useState<Partial<MyRating>>({});
  const score = changes.score ?? before?.score ?? null;
  const comment = changes.comment ?? before?.comment ?? "";

  const finish = async (action: () => Promise<void>, done: string) => {
    try {
      await action();
    } catch (failure) {
      toast.error(`Not saved. ${toAppError(failure).message}`);
      return;
    }
    await Promise.all([
      client.invalidateQueries({ queryKey: summaryKey }),
      client.invalidateQueries({ queryKey: myRatingKey(target, userId) }),
    ]);
    toast.success(done);
    onDone();
  };

  return (
    <Sheet
      title={`Rate ${name}`}
      note="Everyone sees the average. Your name can be seen with yours."
      isOpen
      onClose={onClose}
      footer={
        <>
          {before ? (
            <Button
              kind="danger"
              isWide="phone"
              label="Remove"
              busyLabel="Removing"
              onPress={() => finish(() => removeRating(target, userId), "Your rating is removed")}
            />
          ) : (
            <Button kind="outline" isWide="phone" label="Back" onPress={onDone} />
          )}
          <Button
            isWide="phone"
            label="Save"
            busyLabel="Saving"
            isDisabled={!score}
            onPress={() => score && finish(() => saveRating(target, userId, { score, comment }), "Thank you. Your rating is saved")}
          />
        </>
      }
    >
      {isPending ? (
        <RowsSkeleton count={2} />
      ) : error ? (
        <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
      ) : (
        <View className="gap-4 px-5 pb-1 pt-2">
          <StarsField label="Your rating" value={score} onChange={(next) => setChanges({ ...changes, score: next })} />
          <TextField
            label="Why"
            isOptional
            isLong
            isLow
            maxLength={300}
            value={comment}
            onChange={(next) => setChanges({ ...changes, comment: next })}
          />
        </View>
      )}
    </Sheet>
  );
}
