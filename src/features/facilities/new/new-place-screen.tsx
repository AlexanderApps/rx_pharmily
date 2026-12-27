import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { ORGANIZATION_TYPES } from "@/features/profile-updates/fields";
import { useNames } from "@/features/reference-data/api";
import { toAppError } from "@/lib/app-error";
import { addRow } from "@/lib/change-rows";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { Banner } from "@/shared/ui/banner";
import { CheckList } from "@/shared/ui/check-list";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import { SelectField } from "@/shared/ui/select-field";
import { StateView } from "@/shared/ui/state-view";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { refreshPlaces, type PlaceKind } from "../place";
import { PLACES } from "../place-href";
import { newPlace, placeChecks, placeErrors, toCreationRow, type PlaceDraft, type PlaceErrors } from "./draft";

const BACK = { label: "Facilities", href: PLACES };

const KINDS: { value: PlaceKind; label: string }[] = [
  { value: "facility", label: "A facility" },
  { value: "organization", label: "An organization" },
];

/** Someone verified asks for it, and an admin makes it. They run it from then on. */
export function NewPlaceScreen() {
  const me = useMe();
  const { links } = useFrame();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  if (me.verification === "verified") return <Form start={kind === "organization" ? "organization" : "facility"} />;
  return (
    <Page title="New facility" back={BACK}>
      <StateView
        icon="shield-lock-outline"
        tone="blue"
        title="Get verified first"
        text="Then you can add the facility you run."
        action={{ label: "Open Verification", onPress: () => router.push(links.verification) }}
      />
    </Page>
  );
}

function Form({ start }: { start: PlaceKind }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const regions = useNames("regions");
  const types = useNames("facility_types");
  // The same for every try, so that it can't arrive twice.
  const [id] = useState(newId);
  const [draft, setDraft] = useState(() => newPlace(start));
  const [errors, setErrors] = useState<PlaceErrors>({});
  const { kind } = draft;
  const isFacility = kind === "facility";
  const hasText = Object.entries(draft).some(([field, value]) => field !== "kind" && value.length > 0);
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: hasText,
    title: "Leave without sending?",
    message: "What you filled in is lost.",
    confirmLabel: "Leave",
    cancelLabel: "Stay",
  });

  const change = (part: Partial<PlaceDraft>) => {
    setDraft((before) => ({ ...before, ...part }));
    setErrors((before) => Object.fromEntries(Object.entries(before).filter(([field]) => !(field in part))));
  };
  const send = async () => {
    const problems = placeErrors(draft);
    setErrors(problems);
    if (Object.keys(problems).length) return toast.error("Look at the fields in red");
    try {
      await addRow(`${kind}_creation_requests`, `new ${kind}`, toCreationRow(draft, id, userId));
    } catch (error) {
      return toast.error(`Not sent. ${toAppError(error).message}`);
    }
    allowLeaving();
    await refreshPlaces(client);
    toast.success("Sent. You hear from us once an admin has looked at it.");
    router.replace(PLACES);
  };

  return (
    <FormPage
      page={{
        title: isFacility ? "New facility" : "New organization",
        back: BACK,
        actions: [{ label: "Send to an admin", icon: "send", kind: "main", busyLabel: "Sending", onPress: send }],
      }}
      aside={
        <>
          <CheckList
            title="Before you send it"
            checks={placeChecks(draft)}
            note="An admin looks at it first. Then you run it, and send its papers to get it verified."
          />
          <Banner
            tone="blue"
            icon="information-outline"
            title="Is it here already?"
            text="Search for it first, and ask to join."
            action={{ label: "Search", onPress: () => router.push(`/facilities/join?kind=${kind}` as Href) }}
            isTall
          />
        </>
      }
    >
      <View className="web:md:w-[320px]">
        <ChoiceRow label="What is it?" options={KINDS} value={kind} onChange={(next) => change({ kind: next })} isSmall />
      </View>
      <FormSection title={isFacility ? "The facility" : "The organization"}>
        <TextField label="Name" value={draft.name} onChange={(name) => change({ name })} error={errors.name} />
        <FieldRow>
          {isFacility ? (
            <MultiSelectField
              label="Type"
              values={draft.types}
              options={types}
              onChange={(next) => change({ types: next })}
              error={errors.types}
            />
          ) : (
            <SelectField
              label="Type"
              value={draft.type || null}
              options={ORGANIZATION_TYPES}
              onChange={(type) => change({ type })}
              error={errors.type}
            />
          )}
          <TextField
            label="Registration number"
            isOptional
            value={draft.registrationNumber}
            onChange={(registrationNumber) => change({ registrationNumber })}
            autoCapitalize="characters"
          />
        </FieldRow>
      </FormSection>
      <FormSection title={isFacility ? "Where it is" : "Its headquarters"}>
        <FieldRow>
          <SelectField
            label="Region"
            value={draft.region || null}
            options={regions.map((name) => ({ value: name, label: name }))}
            onChange={(region) => change({ region })}
            error={errors.region}
          />
          <TextField
            label="Ghana Post GPS"
            isOptional={!isFacility}
            icon="map-marker-outline"
            placeholder="GA-000-0000"
            value={draft.location}
            onChange={(location) => change({ location })}
            error={errors.location}
            autoCapitalize="characters"
          />
        </FieldRow>
        {isFacility ? (
          <TextField
            label="Address"
            placeholder="4 Station Road, Aburi"
            value={draft.address}
            onChange={(address) => change({ address })}
            error={errors.address}
          />
        ) : null}
      </FormSection>
      <FormSection title="How to reach it">
        <FieldRow>
          <TextField
            label="Phone"
            isOptional
            value={draft.phone}
            onChange={(phone) => change({ phone })}
            error={errors.phone}
            inputMode="tel"
          />
          <TextField
            label="Email"
            isOptional
            value={draft.email}
            onChange={(email) => change({ email })}
            error={errors.email}
            inputMode="email"
            autoCapitalize="none"
          />
        </FieldRow>
      </FormSection>
    </FormPage>
  );
}
