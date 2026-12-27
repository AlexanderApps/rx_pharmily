import type { ReactNode } from "react";
import { View } from "react-native";
import { placeHref } from "@/features/facilities/place-href";
import { DocumentRow } from "@/features/media/document-row";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import type { RecordView } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { DetailGrid } from "@/shared/ui/detail-grid";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { Section } from "@/shared/ui/section";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { formatDate, formatShortDate, whenInText } from "@/shared/utils/format-date";
import { firstNameOf } from "@/shared/utils/format";
import { PressedName } from "../pressed-name";
import { useDecision } from "../use-decision";
import { decideRequest, useRequestCase, type RequestCase } from "./api";
import { isWaiting, KINDS, type RequestKind } from "./kinds";

/** What a yes does, before anyone presses it. */
function effectOf({ kind, asker, place }: RequestCase): string {
  const name = firstNameOf(asker.name);
  if (kind === "new_facility" || kind === "new_organization") {
    return `${name} runs it from then on, and sends its papers for KYC review.`;
  }
  if (kind === "change") return "The new details show at once, for everyone.";
  if (kind === "owner") return "Whoever runs it now stays a member, and can't manage it any more. You can't undo this here.";
  return `Whoever runs ${place?.name ?? "it"} can decide this too.`;
}

function saidOf({ kind, title, asker, place }: RequestCase, isApproved: boolean): string {
  if (!isApproved) return `${asker.name} hears that it's a no`;
  if (kind === "new_facility" || kind === "new_organization") return `${title} is here now`;
  if (kind === "change") return `${title} shows the new details`;
  if (kind === "owner") return `${asker.name} runs ${title} now`;
  return `${title} is in ${place?.name ?? "it"} now`;
}

/** One request with everything needed to decide it. */
export function useRequestRecord(
  kind: RequestKind | undefined,
  id: string | undefined,
  onDecided: () => void,
): { record: RecordView | null; state?: ReactNode } {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isWide = layout === "pc" || layout === "large";
  const { data: found, error, refetch } = useRequestCase(kind, id);
  const isOwner = kind === "owner";
  const canDecide = !!kind && !!found && isWaiting(kind, found.status);
  const save = (isApproved: boolean) => (note: string) => decideRequest(kind!, id!, isApproved, note);
  const { decision, asks } = useDecision({
    id: `${kind} ${id}`,
    noteLabel: isOwner ? "Why you decide this" : `Note to ${found ? firstNameOf(found.asker.name) : "them"}`,
    answers: canDecide
      ? [
          { label: "Reject", kind: "danger", needsNote: true, save: save(false), said: saidOf(found, false) },
          {
            label: kind === "change" ? "Apply" : isOwner ? "Change owner" : "Approve",
            kind: "main",
            needsNote: isOwner,
            check: isOwner
              ? () =>
                  confirm({
                    title: `Make ${found.asker.name} the owner?`,
                    message: `${found.owners?.map(({ name }) => name).join(" and ") || "Whoever runs it now"} becomes a member of ${found.title}. You can't undo this here.`,
                    confirmLabel: "Change owner",
                  })
              : undefined,
            save: save(true),
            said: saidOf(found, true),
          },
        ]
      : [],
    onDecided,
  });

  if (!kind || !id) return { record: null };
  if (!found) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }
  const { label } = KINDS[kind];
  const asked = `asked ${whenInText(found.sentAt)}`;
  const about = (
    <>
      <DetailRows details={factsOf(found)} />
      {canDecide ? (
        isOwner ? (
          <Banner tone="amber" icon="alert-outline" text={effectOf(found)} />
        ) : (
          <Text kind="help" tone="faint">
            {effectOf(found)}
          </Text>
        )
      ) : null}
    </>
  );
  return {
    record: {
      id: `${kind} ${id}`,
      code: isPhone ? label : `${label} · ${asked}`,
      title: found.title,
      when: `A${asked.slice(1)}`,
      status: canDecide ? <Tag label="Waiting" tone="amber" icon="clock-outline" /> : <Tag {...statusWord("request", found.status === "merged" ? "approved" : found.status)} />,
      aside: isWide ? about : undefined,
      body: (
        <>
          <Body found={found} canDecide={canDecide} isWide={isWide} />
          {/* What is asked comes first where they stand under each other. */}
          {isWide ? null : about}
          {!canDecide && found.reason ? (
            <Banner tone={found.status === "rejected" ? "red" : "grey"} icon="message-text-outline" title="What they read." text={found.reason} />
          ) : null}
        </>
      ),
      decision,
      followKey: asks,
    },
  };
}

function factsOf({ kind, asker, decidedAt, decidedBy, memberSince }: RequestCase): Detail[] {
  return [
    {
      label: "Asked by",
      value: <PressedName id={asker.id} name={asker.name} />,
    },
    { label: "Works as", value: asker.profession },
    { label: "Verified", value: asker.isVerified ? "Yes" : "No" },
    { label: "Facilities", value: asker.facilities.join(", ") || "None yet" },
    ...(kind === "owner" ? [{ label: "Member since", value: memberSince ? formatShortDate(memberSince) : "Not a member" }] : []),
    { label: "Here since", value: formatDate(asker.joinedAt) },
    ...(decidedAt ? [{ label: "Decided", value: [formatShortDate(decidedAt), decidedBy].filter(Boolean).join(", by ") }] : []),
  ];
}

function Body({ found, canDecide, isWide }: { found: RequestCase; canDecide: boolean; isWide: boolean }) {
  const { place, newPlace, facility, changes, why, owners, documents, earlier, asker, kind } = found;
  const { group } = KINDS[kind];
  return (
    <>
      {newPlace ? (
        <DetailGrid
          details={[
            { label: "Type", value: newPlace.type },
            { label: "Region", value: newPlace.region },
            ...(kind === "new_facility" ? [{ label: "Address", value: newPlace.address }] : []),
            { label: "Ghana Post GPS", value: newPlace.location },
            { label: "Phone", value: newPlace.phone },
            { label: "Email", value: newPlace.email },
            { label: "Registration number", value: newPlace.registrationNumber },
          ]}
        />
      ) : null}
      {newPlace?.similar.length ? (
        <View className="gap-1.5 rounded-xl bg-amberTint px-3.5 py-3">
          <View className="flex-row items-center gap-2.5">
            <Icon name="content-duplicate" tone="amber" />
            <Text tone="amber" className="min-w-0 flex-1">
              {newPlace.similar.length === 1 ? "This one is here already. Is it the same place?" : "These are here already. Is it one of them?"}
            </Text>
          </View>
          {newPlace.similar.map((one) => (
            <View key={one.id} className="pl-[30px]">
              <TextLink label={[one.name, one.region].filter(Boolean).join(", ")} href={placeHref(one.kind, one.id)} />
            </View>
          ))}
        </View>
      ) : null}
      {group === "joining" ? (
        <Text>
          {facility ? facility.name : asker.name} wants to join {place?.name ?? "it"}.
        </Text>
      ) : null}
      {changes ? <Changes changes={changes} /> : null}
      {group === "owner" && canDecide ? (
        <View className={isWide ? "flex-row items-center gap-3" : "gap-3"}>
          {(owners?.length ? owners : [{ id: "", name: "Nobody", since: null }]).map((one) => (
            <Runner key={one.id} isWide={isWide} name={one.name} note={one.since ? `Runs it now, member since ${formatShortDate(one.since)}` : "Runs it now"} />
          ))}
          <View className="self-center">
            <Icon name={isWide ? "arrow-right" : "arrow-down"} size={22} tone="faint" />
          </View>
          <Runner isWide={isWide} name={asker.name} color={asker.color} imageUrl={asker.imageUrl} note={[asker.profession, asker.isVerified ? "verified" : "not verified"].filter(Boolean).join(", ")} />
        </View>
      ) : null}
      {why ? (
        <Section title="Why">
          <Text tone="quiet" selectable>
            {why}
          </Text>
        </Section>
      ) : null}
      {changes || group === "owner" ? (
        <Section title="Documents">
          {documents.length ? (
            <View className="-mt-1.5">
              {documents.map((document, index) => (
                <DocumentRow
                  key={document.uri}
                  bucket={document.bucket}
                  place={document.uri}
                  title={documents.length > 1 ? `Document ${index + 1}` : "Document"}
                  note={document.name}
                />
              ))}
            </View>
          ) : (
            <Text tone="faint">Nothing was sent with it.</Text>
          )}
        </Section>
      ) : null}
      {earlier?.length ? (
        <Section title="Asked for before">
          <DetailRows
            details={earlier.map((one) => ({
              label: one.name,
              value: `${one.status === "approved" ? "Approved" : "Rejected"}, ${formatShortDate(one.at)}`,
            }))}
          />
        </Section>
      ) : null}
      {place ? (
        <View className="flex-row">
          <TextLink label={`Open ${place.name}`} href={placeHref(place.kind, place.id)} />
        </View>
      ) : null}
    </>
  );
}

interface RunnerProps {
  name: string;
  note: string;
  color?: string | null;
  imageUrl?: string | null;
  isWide: boolean;
}

function Runner({ name, note, color, imageUrl, isWide }: RunnerProps) {
  return (
    <View className={`min-w-0 flex-row items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 web:md:rounded-xl ${isWide ? "flex-1" : ""}`}>
      <Avatar name={name} color={color} imageUrl={imageUrl} size={44} />
      <View className="min-w-0 flex-1">
        <Text kind="strong">{name}</Text>
        <Text kind="help" tone="faint">
          {note}
        </Text>
      </View>
    </View>
  );
}

/** Before and after beside each other. On a phone they stand under each other. */
function Changes({ changes }: { changes: NonNullable<RequestCase["changes"]> }) {
  return (
    <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
      <View aria-hidden className="hidden flex-row gap-3.5 border-b border-line pb-[7px] web:md:flex">
        {["", "Now", "Will be"].map((label) => (
          <Text key={label} kind="small" tone="faint" className={label ? "flex-1" : "w-[150px]"}>
            {label}
          </Text>
        ))}
      </View>
      {changes.map(({ key, label, before, after }, index) => (
        <View
          key={key}
          accessible
          aria-label={`${label}: now ${before || "nothing"}, will be ${after || "nothing"}`}
          className={`gap-0.5 py-3 web:md:flex-row web:md:items-center web:md:gap-3.5 web:md:border-b web:md:border-t-0 web:md:border-line web:md:py-[11px] ${index ? "border-t border-line" : ""}`}
        >
          <Text kind="help" tone="faint" className="web:md:w-[150px]">
            {label}
          </Text>
          <Text tone="faint" className={`web:md:flex-1 ${before ? "line-through" : ""}`}>
            {before || "Nothing"}
          </Text>
          <Text className="font-semibold web:md:flex-1">{after || "Nothing"}</Text>
        </View>
      ))}
    </View>
  );
}
