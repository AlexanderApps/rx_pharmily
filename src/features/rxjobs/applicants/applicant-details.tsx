import { View } from "react-native";
import { Avatar } from "@/shared/ui/avatar";
import { DetailRows } from "@/shared/ui/detail-rows";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { Verified } from "@/shared/ui/verified";
import { timeAgoInText } from "@/shared/utils/time-ago";
import type { Application } from "../api";

const sentence = (words: string) => words[0].toUpperCase() + words.slice(1);

/** One person who applied: who they are, where it stands and what they wrote. */
export function ApplicantDetails({ application }: { application: Application }) {
  const { name, profession, region, about, color, imageUrl, isVerified, note, status, appliedAt } = application;
  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3">
        <Avatar name={name} color={color} imageUrl={imageUrl} size={44} />
        <View className="min-w-0 flex-1">
          <Text kind="section" role="heading" aria-level={3}>
            {name}
          </Text>
          {profession ? <Text tone="quiet">{profession}</Text> : null}
        </View>
      </View>
      {isVerified ? <Verified label="Verified" /> : null}
      <DetailRows
        details={[
          { icon: "calendar-blank-outline", label: "Applied", value: sentence(timeAgoInText(appliedAt)) },
          { icon: "map-marker-outline", label: "Region", value: region },
          { icon: "briefcase-outline", label: "Now", value: <StatusTag of="applicant" value={status} /> },
        ]}
      />
      <Block title="Cover note" text={note || "They didn't write one."} />
      {about ? <Block title="About them" text={about} /> : null}
    </View>
  );
}

const Block = ({ title, text }: { title: string; text: string }) => (
  <View className="gap-1">
    <Text kind="strong" role="heading" aria-level={4}>
      {title}
    </Text>
    <Text tone="quiet" selectable>
      {text}
    </Text>
  </View>
);
