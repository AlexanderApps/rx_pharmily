import type { Href } from "expo-router";
import { MediaField } from "@/features/media/media-field";
import { uploadAdMedia } from "@/lib/ad-media-storage";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import { DetailRows } from "@/shared/ui/detail-rows";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { needsFda, withPlan, type Draft } from "../draft";
import { NextSteps, type Step } from "../next-steps";
import { AD_CATEGORIES, FEATURED_DAYS, moneyText, PLANS } from "../plans";
import type { AdCategory, ShownAdStatus } from "../types/ads.types";
import { useDraft } from "./use-draft";

interface AdFormProps {
  start: Draft;
  /** Where the ad that is changed stands. Left out for a new one. */
  status?: ShownAdStatus;
  isPaid?: boolean;
}

/** A new ad, or one that an admin hasn't approved yet. */
export function AdForm({ start, status, isPaid = false }: AdFormProps) {
  const isNew = !status;
  const sendLabel = isNew ? "Send and pay" : status === "rejected" ? "Send again" : "Save changes";
  const { draft, change, changeMedia, errors, isChanged, finish } = useDraft(start, { isNew, isPaid, sendLabel });
  return (
    <FormPage
      page={{
        title: isNew ? "Create an ad" : "Edit ad",
        subtitle: !isNew && isChanged ? "Changes not sent" : undefined,
        back: { label: "RxAds", href: "/ads" as Href },
        actions: [{ label: sendLabel, icon: "send-outline", kind: "main", busyLabel: "Sending", onPress: finish }],
      }}
      aside={
        <>
          <FormSection title="How long it shows">
            {isNew ? (
              <RadioCards
                label="How long it shows"
                value={draft.plan.id}
                onChange={(planId) => change(withPlan(planId))}
                options={PLANS.map(({ id, days, price }) => ({
                  value: id,
                  label: `${days} days`,
                  help: days >= FEATURED_DAYS ? "Featured: comes first, with a mark" : "In the list with the others",
                  end: moneyText(price),
                }))}
              />
            ) : (
              <DetailRows
                details={[{ label: "Time bought", value: `${draft.plan.days} days, ${moneyText(draft.plan.price)}` }]}
              />
            )}
          </FormSection>
          <FormSection title="What happens next">
            <NextSteps steps={stepsFor(draft, isPaid)} />
          </FormSection>
        </>
      }
    >
      <FormSection title="The ad">
        <TextField
          label="Title"
          placeholder="Vaccine fridge that survives power cuts"
          value={draft.title}
          onChange={(title) => change({ title })}
          maxLength={100}
          error={errors.title}
        />
        <TextField
          label="What you want to say"
          placeholder="What it is, who it is for and how to get it"
          value={draft.text}
          onChange={(text) => change({ text })}
          maxLength={2000}
          isLong
          error={errors.text}
        />
        <MediaField
          value={draft.media}
          store={uploadAdMedia}
          help="Up to 6 photos, or one video. The first one shows in the list."
          onChange={changeMedia}
        />
      </FormSection>
      <FormSection title="Details">
        <FieldRow>
          <SelectField
            label="Category"
            value={draft.category}
            options={(Object.keys(AD_CATEGORIES) as AdCategory[]).map((category) => ({
              value: category,
              label: AD_CATEGORIES[category],
            }))}
            onChange={(category) => change({ category })}
            error={errors.category}
          />
          {needsFda(draft.category) ? (
            <TextField
              label="FDA number"
              placeholder="FDA-GH-2026-00412"
              value={draft.fdaNumber}
              onChange={(fdaNumber) => change({ fdaNumber })}
              autoCapitalize="characters"
              maxLength={60}
              help="Medicines and medical devices need one."
              error={errors.fdaNumber}
            />
          ) : null}
        </FieldRow>
        <TextField
          label="Website"
          placeholder="example.com"
          value={draft.website}
          onChange={(website) => change({ website })}
          autoCapitalize="none"
          keyboardType="url"
          isOptional
          error={errors.website}
        />
      </FormSection>
    </FormPage>
  );
}

function stepsFor({ plan }: Draft, isPaid: boolean): Step[] {
  const review: Step = { label: "An admin reads it", note: "You get a notification either way", state: "later" };
  const live: Step = { label: `It shows for ${plan.days} days`, note: "The days start when it goes live", state: "later" };
  const payment: Step = isPaid
    ? { label: "Paid", note: "You don't pay again for a change", state: "done" }
    : { label: `You pay ${moneyText(plan.price)}`, note: "By mobile money, with a reference we give you", state: "later" };
  return [payment, review, live];
}
