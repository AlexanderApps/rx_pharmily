import { View } from "react-native";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Avatar } from "@/shared/ui/avatar";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { JOB_TYPES, type Job } from "./api";

/** Who is hiring. On top of the page on a phone, and under the job on a PC. */
export function EmployerCard({ job }: { job: Job }) {
  return (
    <View className="flex-row items-center gap-3 web:md:border-t web:md:border-line web:md:pt-4">
      <Avatar name={job.company} size={44} />
      <View className="min-w-0 flex-1">
        <Text kind="strong">{job.company}</Text>
        <Text kind="help" tone="quiet">
          {job.place}
          {job.isVerified ? (
            <Text kind="help" tone="green" className="font-semibold">
              {job.place ? " · " : ""}Verified
            </Text>
          ) : null}
        </Text>
      </View>
    </View>
  );
}

/** Pay, type and the last day: rows on a phone, side by side on a PC. */
export function JobFacts({ job }: { job: Job }) {
  const facts = [
    { icon: "cash-check", label: "Pay", value: job.pay },
    { icon: "briefcase-outline", label: "Type", value: JOB_TYPES[job.type] ?? job.type },
    { icon: "calendar-blank-outline", label: "Apply by", value: job.deadline ? formatShortDate(job.deadline) : "Any time" },
    ...(job.categories.length
      ? [{ icon: "tag-outline" as const, label: "Category", value: job.categories.join(", ") }]
      : []),
  ] satisfies (Detail & { value: string })[];
  return (
    <>
      <OnPhone>
        <DetailRows details={facts} />
      </OnPhone>
      <OnLarge>
        <View className="flex-row flex-wrap gap-y-3.5 rounded-xl border border-line px-4 py-3.5">
          {facts.map(({ icon, label, value }) => (
            <View key={label} className="w-1/2 flex-row items-center gap-2.5 pr-3">
              <Icon name={icon} size={20} tone="faint" />
              <View className="min-w-0 flex-1">
                <Text kind="small" tone="faint">
                  {label}
                </Text>
                <Text kind="strong">{value || "Not given"}</Text>
              </View>
            </View>
          ))}
        </View>
      </OnLarge>
    </>
  );
}

export function JobText({ job }: { job: Job }) {
  return (
    <>
      {job.about ? (
        <View className="gap-1">
          <Text kind="strong" role="heading" aria-level={3}>
            About the job
          </Text>
          <Text tone="quiet" selectable className="max-w-[640px]">
            {job.about}
          </Text>
        </View>
      ) : null}
      {job.requirements.length ? (
        <View className="gap-2">
          <Text kind="strong" role="heading" aria-level={3}>
            What they ask for
          </Text>
          {job.requirements.map((one, index) => (
            <View key={index} className="flex-row gap-2">
              <Icon name="check" size={18} tone="green" />
              <Text className="max-w-[620px] flex-1">{one}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}
