import type { Href } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Avatar } from "@/shared/ui/avatar";
import { Card } from "@/shared/ui/card";
import { StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { useArrowKeys } from "@/shared/ui/use-arrow-keys";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { timeAgoInText } from "@/shared/utils/time-ago";
import type { Application, Job } from "../api";

type Show = "all" | "new" | "shortlisted";

const SHOWN: Record<Show, (application: Application) => boolean> = {
  all: () => true,
  new: ({ status }) => status === "submitted" || status === "reviewing",
  shortlisted: ({ status }) => status === "shortlisted" || status === "hired",
};

interface ApplicantsProps {
  job: Job;
  applications: Application[];
  /** The one that is shown beside them. Without room for that, each opens as a page. */
  pickedId: string | undefined;
  isBeside: boolean;
  onPick: (id: string) => void;
}

/** Everyone who applied. */
export function Applicants({ job, applications, pickedId, isBeside, onPick }: ApplicantsProps) {
  const [show, setShow] = useState<Show>("all");
  const shown = applications.filter(SHOWN[show]);
  const item = useArrowKeys(
    shown.map((application) => application.id),
    pickedId ?? null,
    onPick,
  );
  const count = applications.length;

  return (
    <View className="gap-3">
      <View className="min-h-9 flex-row flex-wrap items-center gap-x-3 gap-y-2">
        <Text kind="strong" role="heading" aria-level={3} className="mr-auto">
          {count ? `${count} ${count === 1 ? "applicant" : "applicants"}` : "Applicants"}
        </Text>
        {count > 1 ? (
          <View>
            <ViewTabs
              label="Show"
              views={[
                { value: "all", label: "All" },
                { value: "new", label: "New" },
                { value: "shortlisted", label: "Shortlisted" },
              ]}
              value={show}
              onChange={setShow}
            />
          </View>
        ) : null}
      </View>
      {shown.length ? (
        isBeside ? (
          <View role="radiogroup" aria-label="Applicants" className="gap-3">
            {shown.map((application, index) => (
              <Pressable
                key={application.id}
                role="radio"
                aria-checked={application.id === pickedId}
                aria-label={`${application.name}, ${application.profession}`}
                onPress={() => onPick(application.id)}
                className={`flex-row gap-3 rounded-xl bg-card p-3.5 ${application.id === pickedId ? "-m-px border-2 border-primary" : "border border-line hover:border-faint active:bg-sunken"}`}
                {...item(index)}
              >
                <Row application={application} />
              </Pressable>
            ))}
          </View>
        ) : (
          <View className="gap-2.5 web:md:gap-3">
            {shown.map((application) => (
              <Card
                key={application.id}
                href={`/jobs/applicant?id=${application.id}&job=${job.id}` as Href}
                className="flex-row gap-3 p-3.5"
              >
                <Row application={application} />
              </Card>
            ))}
          </View>
        )
      ) : (
        <Card>
          <StateView
            icon="account-group-outline"
            title={count ? "Nobody here" : job.status === "open" ? "No applicants yet" : "No applicants"}
            text={
              count
                ? "Look under All for everyone who applied."
                : job.status === "open"
                  ? "You get a notification when someone applies."
                  : "Nobody applied before it closed."
            }
          />
        </Card>
      )}
    </View>
  );
}

function Row({ application }: { application: Application }) {
  const { name, profession, color, imageUrl, isVerified, note, status, appliedAt } = application;
  return (
    <>
      <Avatar name={name} color={color} imageUrl={imageUrl} size={44} />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-start gap-2">
          <Text kind="strong" className="mr-auto shrink">
            {name}
          </Text>
          <StatusTag of="applicant" value={status} />
        </View>
        <Text kind="help" tone="faint">
          {[[profession, isVerified ? "verified" : null].filter(Boolean).join(", "), timeAgoInText(appliedAt)]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        {note ? (
          <Text tone="quiet" numberOfLines={1} className="pt-1">
            {note}
          </Text>
        ) : null}
      </View>
    </>
  );
}
