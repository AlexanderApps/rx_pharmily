import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useDeferredValue, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { addPriceList, refreshPrices } from "./api";
import { Rows } from "./prices";
import { MOST_PRICES, readPrices } from "./read-prices";

interface Facility {
  id: string;
  name: string;
}

const SAMPLE = "Amoxicillin 500 mg caps, 38.50, Box of 100";
/** Enough to see that it was read well. */
const SHOWN = 20;

function useNewPriceList(facility: Facility) {
  const client = useQueryClient();
  // The same for every try, so that it can't be there twice.
  const [id] = useState(newId);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<{ title?: string; text?: string }>({});
  // Typing stays quick with a long list in the field.
  const read = useDeferredValue(text);
  const { items, withoutPrice } = useMemo(() => readPrices(read), [read]);

  /** The id once it is saved, or null when something is in the way. */
  const save = async (): Promise<string | null> => {
    const { items: all } = readPrices(text);
    const problems = {
      ...(title.trim() ? {} : { title: "Give it a name, such as January rates." }),
      ...(!all.length
        ? { text: "Add at least one product with its price." }
        : all.length > MOST_PRICES
          ? { text: `That is ${all.length.toLocaleString("en")} products. Split it into lists of at most ${MOST_PRICES.toLocaleString("en")}.` }
          : {}),
    };
    setErrors(problems);
    if (Object.keys(problems).length) return null;
    try {
      await addPriceList(id, facility.id, title, all);
    } catch (error) {
      toast.error(`Not saved. Try again. ${toAppError(error).message}`);
      return null;
    }
    await refreshPrices(client, facility.id);
    toast.success(`${title.trim()} is saved`);
    return id;
  };

  return {
    title,
    text,
    errors,
    items,
    withoutPrice,
    save,
    hasText: !!(title.trim() || text.trim()),
    saveLabel: items.length ? `Save ${items.length.toLocaleString("en")} ${items.length === 1 ? "product" : "products"}` : "Save",
    changeTitle: (next: string) => {
      setTitle(next);
      setErrors(({ text: other }) => ({ text: other }));
    },
    changeText: (next: string) => {
      setText(next);
      setErrors(({ title: other }) => ({ title: other }));
    },
  };
}

function Fields({ form }: { form: ReturnType<typeof useNewPriceList> }) {
  const { title, text, errors, items, withoutPrice } = form;
  const names = withoutPrice.slice(0, 3).join(", ");
  const rest = withoutPrice.length - 3;
  return (
    <View className="gap-4">
      <TextField label="Name" value={title} onChange={form.changeTitle} error={errors.title} maxLength={80} placeholder="January rates" />
      <TextField
        label="Paste it from Excel, or as CSV"
        help="One product on each line: name, price, unit."
        value={text}
        onChange={form.changeText}
        error={errors.text}
        placeholder={SAMPLE}
        autoCapitalize="none"
        isLong
      />
      {withoutPrice.length ? (
        <Banner
          tone="amber"
          icon="alert-outline"
          title={withoutPrice.length === 1 ? "1 line has no price" : `${withoutPrice.length} lines have no price`}
          text={`${names}${rest > 0 ? ` and ${rest} more are` : withoutPrice.length === 1 ? " is" : " are"} left out.`}
          isTall
        />
      ) : null}
      {items.length ? (
        <View className="gap-2">
          <Text kind="label" tone="quiet" aria-live="polite">
            {items.length === 1 ? "1 product found" : `${items.length.toLocaleString("en")} products found`}
          </Text>
          <Rows lines={items.slice(0, SHOWN).map(({ unit, ...item }) => ({ ...item, unit: unit ?? undefined }))} />
          {items.length > SHOWN ? (
            <Text kind="help" tone="faint">
              And {(items.length - SHOWN).toLocaleString("en")} more.
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const LEAVE = {
  title: "Leave without saving?",
  message: "What you pasted is lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

interface DialogProps {
  facility: Facility;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
}

export function NewPriceListDialog({ facility, isOpen, onClose, onSaved }: DialogProps) {
  const form = useNewPriceList(facility);
  const close = async () => {
    if (!form.hasText || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  const save = async () => {
    const saved = await form.save();
    if (saved) onSaved(saved);
  };
  return (
    <Sheet
      title="New price list"
      note={facility.name}
      isOpen={isOpen}
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
          <Button isWide="phone" label={form.saveLabel} busyLabel="Saving" onPress={save} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-1">
        <Fields form={form} />
      </View>
    </Sheet>
  );
}

/** The same as a page, on a phone. */
export function NewPriceListScreen() {
  const isPhone = useLayout() === "phone";
  const me = useMe();
  const { facility: asked } = useLocalSearchParams<{ facility?: string }>();
  const facility = me.facilities.find((one) => one.id === asked) ?? me.facilities[0];
  if (!facility) return <Redirect href={"/price-lists" as Href} />;
  if (!isPhone) return <Redirect href={`/price-lists/record?facility=${facility.id}&new=1` as Href} />;
  return <NewPage facility={facility} />;
}

function NewPage({ facility }: { facility: Facility }) {
  const form = useNewPriceList(facility);
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: form.hasText, ...LEAVE });
  const save = async () => {
    const saved = await form.save();
    if (!saved) return;
    allowLeaving();
    router.replace(`/price-lists/record?facility=${facility.id}&id=${saved}` as Href);
  };
  return (
    <Page
      title="New price list"
      subtitle={facility.name}
      back={{ label: "Price lists", href: `/price-lists?facility=${facility.id}` as Href }}
      actions={[{ label: form.saveLabel, icon: "content-save-outline", kind: "main", busyLabel: "Saving", onPress: save }]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 pb-8">
        <Fields form={form} />
      </ScrollView>
    </Page>
  );
}
