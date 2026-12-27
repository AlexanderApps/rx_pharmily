import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { AskChangeDialog } from "@/features/profile-updates/ask-change-dialog";
import { openPerson } from "@/features/people/open-person";
import { useNames } from "@/features/reference-data/api";
import { SettingsPage } from "@/features/settings/settings-page";
import { toAppError } from "@/lib/app-error";
import { changeRow } from "@/lib/change-rows";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FieldRow, FormSection } from "@/shared/layout/form-page";
import { OnLarge } from "@/shared/layout/on-size";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { SelectField } from "@/shared/ui/select-field";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { checkPhoneNumber } from "@/shared/utils/phone-number";
import { CheckedDetails } from "./checked-details";
import { checkedValues, toColumns, useMyProfile, useProfileSwitch, useRefreshMe, type MyProfile, type ProfileFields } from "./my-profile";
import { PhotoButton } from "./photo-button";
import { GENDER_OPTIONS, professionName, ROLE_OPTIONS, TITLE_OPTIONS, verifiedName } from "./words";

const PAGE = { at: "profile", title: "My profile", note: "What people in RxPharmily know about you." } as const;

export function ProfileScreen() {
  const { data: profile, error, refetch } = useMyProfile();
  if (profile) return <Mine profile={profile} />;
  return (
    <SettingsPage {...PAGE}>
      {error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />}
    </SettingsPage>
  );
}

type Changes = Partial<ProfileFields>;

function Mine({ profile }: { profile: MyProfile }) {
  const { ask } = useLocalSearchParams<{ ask?: string }>();
  const isPhone = useLayout() === "phone";
  const refreshMe = useRefreshMe();
  // Only what they changed, so the rest follows when it changes somewhere else.
  const [changes, setChanges] = useState<Changes>({});
  const [errors, setErrors] = useState<Changes>({});
  const values: ProfileFields = { ...profile, ...changes };
  const changed = Object.fromEntries(
    Object.entries(changes).filter(([field, value]) => value.trim() !== profile[field as keyof ProfileFields]),
  ) as Changes;
  const isChanged = Object.keys(changed).length > 0;
  useUnsavedChangesGuard({
    hasUnsavedChanges: isChanged,
    title: "Leave without saving?",
    message: "What you changed in your profile is lost.",
    confirmLabel: "Leave",
    cancelLabel: "Stay",
  });

  const change = (more: Changes) => {
    setChanges((before) => ({ ...before, ...more }));
    setErrors({});
  };
  const save = async () => {
    if (!isChanged) return toast.info("Nothing has changed");
    const problems: Changes = {};
    if (changed.fullName !== undefined && !changed.fullName.trim()) problems.fullName = "Your name can't be empty.";
    if (changed.phone?.trim()) {
      const { e164, error } = checkPhoneNumber(changed.phone);
      if (e164) changed.phone = e164;
      else problems.phone = error;
    }
    setErrors(problems);
    if (Object.keys(problems).length) return toast.error("Look at the fields in red");
    try {
      await changeRow("profiles", "my profile", profile.id, toColumns(changed));
    } catch (error) {
      return toast.error(`Not saved. ${toAppError(error).message}`);
    }
    await refreshMe();
    setChanges({});
    toast.success("Your profile is saved");
  };

  const form = { values, errors, change };
  const isFree = profile.verification === "unverified" || profile.verification === "rejected";
  return (
    <SettingsPage
      {...PAGE}
      actions={[
        {
          label: "See what others see",
          icon: "account-eye-outline",
          kind: "icon",
          only: "phone",
          onPress: () => openPerson(profile.id),
        },
        { label: "Save", icon: "content-save-outline", kind: "main", busyLabel: "Saving", onPress: save },
      ]}
      aside={<Others profile={profile} />}
    >
      <Head profile={profile} />
      {isFree ? (
        <Details {...form} />
      ) : (
        <CheckedDetails
          profile={profile}
          onAsk={() => (isPhone ? router.push("/profile/change") : router.setParams({ ask: "1" }))}
        />
      )}
      <About {...form} />
      <AskChangeDialog
        owner={{ type: "user", id: profile.id }}
        now={checkedValues(profile)}
        isOpen={!!ask && !isPhone && profile.verification === "verified"}
        onClose={() => router.setParams({ ask: undefined })}
      />
    </SettingsPage>
  );
}

function Head({ profile }: { profile: MyProfile }) {
  const { fullName, email, color, imageUrl, verification, profession } = profile;
  const word = STATUS_WORDS.kyc[verification];
  return (
    <View className="flex-row flex-wrap items-center gap-3.5 web:md:gap-4 web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface web:md:p-[18px]">
      <Avatar name={fullName} color={color} imageUrl={imageUrl} size={64} />
      <View className="min-w-[180px] flex-1 gap-0.5">
        <Text className="!text-[18px] font-semibold !leading-6" numberOfLines={2}>
          {fullName}
        </Text>
        <Text tone="faint" numberOfLines={1}>
          {email}
        </Text>
        <View className="pt-0.5">
          <Tag {...word} label={verification === "verified" ? verifiedName(profession) : word.label} />
        </View>
      </View>
      <View className="flex-row gap-2">
        <PhotoButton hasPhoto={!!imageUrl} />
      </View>
    </View>
  );
}

interface FormProps {
  values: ProfileFields;
  errors: Changes;
  change: (more: Changes) => void;
}

/** What an admin compares with the documents. Free to change until they are sent. */
function Details({ values, errors, change }: FormProps) {
  return (
    <FormSection title="Your details">
      <TextField
        label="Full name"
        help="As it is on your documents."
        value={values.fullName}
        onChange={(fullName) => change({ fullName })}
        error={errors.fullName}
        autoComplete="name"
      />
      <FieldRow>
        <SelectField
          label="Title"
          isOptional
          value={values.title || null}
          options={TITLE_OPTIONS}
          onChange={(title) => change({ title })}
        />
        <SelectField label="Role" value={values.role} options={ROLE_OPTIONS} onChange={(role) => change({ role })} />
      </FieldRow>
      <FieldRow>
        <TextField
          label="Licence number"
          isOptional
          value={values.licenseNumber}
          onChange={(licenseNumber) => change({ licenseNumber })}
          autoCapitalize="characters"
        />
        <TextField
          label="Phone"
          isOptional
          value={values.phone}
          onChange={(phone) => change({ phone })}
          error={errors.phone}
          inputMode="tel"
          autoComplete="tel"
        />
      </FieldRow>
    </FormSection>
  );
}

function About({ values, change }: FormProps) {
  const regions = useNames("regions");
  const names = values.region && !regions.includes(values.region) ? [values.region, ...regions] : regions;
  return (
    <FormSection title="About you">
      <FieldRow>
        <SelectField
          label="Region"
          isOptional
          value={values.region || null}
          options={names.map((name) => ({ value: name, label: name }))}
          onChange={(region) => change({ region })}
        />
        <SelectField
          label="Gender"
          isOptional
          value={values.gender || null}
          options={GENDER_OPTIONS}
          onChange={(gender) => change({ gender })}
        />
      </FieldRow>
      <TextField
        label="Ghana Post GPS"
        isOptional
        placeholder="GA-000-0000"
        icon="map-marker-outline"
        value={values.location}
        onChange={(location) => change({ location })}
        autoCapitalize="characters"
      />
      <TextField
        label="A few words about you"
        isOptional
        isLong
        isLow
        maxLength={300}
        value={values.bio}
        onChange={(bio) => change({ bio })}
      />
    </FormSection>
  );
}

/** These apply straight away. */
function Others({ profile }: { profile: MyProfile }) {
  const change = useProfileSwitch();
  const { fullName, color, imageUrl, profession, showEmail, showPhone, isSuperintendent } = profile;
  const who = (isShown: boolean) => (isShown ? "On: everyone who is signed in can see it" : "Off: only you see it");
  return (
    <FormSection title="What others see">
      <OnLarge>
        <View className="flex-row items-center gap-3">
          <Avatar name={fullName} color={color} imageUrl={imageUrl} size={44} />
          <View className="min-w-0 flex-1">
            <Text kind="strong" numberOfLines={1}>
              {fullName}
            </Text>
            {profession ? (
              <Text kind="help" tone="faint">
                {professionName(profession)}
              </Text>
            ) : null}
          </View>
        </View>
      </OnLarge>
      <View className="-my-1.5">
        <SwitchRow
          label="Show my email"
          help={who(showEmail)}
          isOn={showEmail}
          onChange={(isOn) => void change("showEmail", isOn)}
        />
        <View className="h-px bg-line" />
        <SwitchRow
          label="Show my phone"
          help={who(showPhone)}
          isOn={showPhone}
          onChange={(isOn) => void change("showPhone", isOn)}
        />
        {/* The database takes this from verified pharmacists only. */}
        {profession === "Pharmacist" ? (
          <>
            <View className="h-px bg-line" />
            <SwitchRow
              label="Available as superintendent"
              help={isSuperintendent ? "On: your profile says so" : "Off"}
              isOn={isSuperintendent}
              onChange={(isOn) => void change("isSuperintendent", isOn)}
            />
          </>
        ) : null}
      </View>
    </FormSection>
  );
}
