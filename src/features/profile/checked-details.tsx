import { useState } from "react";
import { Pressable, View } from "react-native";
import { useLastRequest } from "@/features/profile-updates/api";
import { CHECKED_FIELDS } from "@/features/profile-updates/fields";
import type { Owner } from "@/lib/private-files";
import { FormSection } from "@/shared/layout/form-page";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { phoneText } from "@/shared/utils/phone-number";
import { useRefreshMe, type MyProfile } from "./my-profile";
import { PhoneCodeSheet } from "./phone-code-sheet";
import { professionName, roleName } from "./words";

/** What an admin compared with the documents. It only changes with their yes. */
export function CheckedDetails({ profile, onAsk }: { profile: MyProfile; onAsk: () => void }) {
  const isVerified = profile.verification === "verified";
  const owner: Owner = { type: "user", id: profile.id };
  const { data: last, isPending } = useLastRequest(owner, isVerified);
  const [isConfirming, setIsConfirming] = useState(false);
  const refreshMe = useRefreshMe();
  const canAsk = isVerified && !isPending && last?.state !== "waiting";

  const rows = [
    { label: "Full name", value: profile.fullName },
    { label: "Title", value: profile.title },
    { label: "Profession", value: professionName(profile.profession) },
    { label: "Licence number", value: profile.licenseNumber },
    { label: "Role", value: roleName(profile.role) },
    { label: "Phone", value: phoneText(profile.phone) },
  ];
  const end = (label: string) => {
    if (label !== "Phone" || !profile.phone) return null;
    if (profile.isPhoneVerified) return <Tag label="Confirmed" tone="green" icon="shield-check-outline" />;
    return profile.isPhoneApproved ? <Button kind="tint" label="Confirm it" onPress={() => setIsConfirming(true)} /> : null;
  };

  return (
    <FormSection
      title={isVerified ? "Checked when you were verified" : "An admin is checking these"}
      action={
        canAsk ? (
          <OnLarge>
            <Button kind="outline" label="Ask for a change" onPress={onAsk} />
          </OnLarge>
        ) : undefined
      }
    >
      {last?.state === "waiting" ? (
        <Banner
          tone="amber"
          icon="clock-outline"
          title="An admin is looking at your change"
          text={`${wordsOf(last.keys)}, sent ${formatShortDate(last.sentAt)}.`}
          isTall
        />
      ) : last?.state === "refused" ? (
        <Banner tone="red" icon="close-circle-outline" title="Your last change was not accepted" text={last.reason ?? undefined} isTall />
      ) : null}
      <View className="overflow-hidden rounded-2xl border border-line bg-card px-3.5 web:md:-my-1.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
        {rows.map(({ label, value }, index) => (
          <View
            key={label}
            className={`min-h-[46px] flex-row items-center gap-2.5 border-line py-1.5 web:md:min-h-[39px] ${index ? "border-t" : ""}`}
          >
            <Text tone="quiet" className="mr-auto shrink-0 web:md:mr-0 web:md:w-[150px] web:md:!text-faint">
              {label}
            </Text>
            <OnPhone>{end(label)}</OnPhone>
            <Text
              tone={value ? "text" : "faint"}
              className={`shrink text-right web:md:flex-1 web:md:text-left ${value ? "font-semibold web:md:font-medium" : ""}`}
            >
              {value || "Not given"}
            </Text>
            <OnLarge>
              {end(label)}
              <Icon name="lock-outline" size={16} tone="faint" />
            </OnLarge>
          </View>
        ))}
        {canAsk ? (
          <OnPhone>
            <Pressable
              role="button"
              onPress={onAsk}
              className="min-h-12 flex-row items-center border-t border-line active:opacity-70"
            >
              <Text kind="button" tone="primary" className="mr-auto">
                Ask for a change
              </Text>
              <Icon name="chevron-right" tone="primary" />
            </Pressable>
          </OnPhone>
        ) : null}
      </View>
      <Text kind="help" tone="faint">
        {isVerified ? "An admin looks at a change to these before it shows." : "You can change them when that is done."}
      </Text>
      <PhoneCodeSheet
        owner={owner}
        phone={phoneText(profile.phone)}
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirmed={refreshMe}
      />
    </FormSection>
  );
}

/** "Full name and phone" */
function wordsOf(keys: string[]): string {
  const names = CHECKED_FIELDS.user.filter(({ key }) => keys.includes(key)).map(({ label }) => label);
  const words = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "Your profile");
  return words[0] + words.slice(1).toLowerCase();
}
