import { useState, type ReactNode } from "react";
import { PersonLink } from "@/features/people/person-link";
import { professionName, PROFESSION_OPTIONS } from "@/features/profile/words";
import type { UserProfession } from "@/features/profile/types/profile.types";
import { toAppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { confirm } from "@/shared/hooks/use-confirm";
import type { RecordView } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { Checkbox } from "@/shared/ui/checkbox";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { HiddenValue } from "@/shared/ui/hidden-value";
import { RowGroup } from "@/shared/ui/row-group";
import { Section } from "@/shared/ui/section";
import { SelectField } from "@/shared/ui/select-field";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { useDecision } from "../use-decision";
import { decideKyc, useKycCase, type KycCase } from "./api";
import { DocumentStage } from "./document-stage";
import { CHECKS, guessProfession } from "./words";

const NOBODY = { id: "", ticked: [] as string[], profession: null as UserProfession | null, isAsked: false };

interface KycRecordOptions {
  /** "1 of 5 waiting" */
  place?: string;
  onDecided: () => void;
}

/** One person, facility or organization with their documents, and the decision about it. */
export function useKycRecord(owner: Owner | undefined, { place, onDecided }: KycRecordOptions): { record: RecordView | null; state?: ReactNode } {
  const isPhone = useLayout() === "phone";
  const { data: found, error, refetch } = useKycCase(owner);
  const key = owner ? `${owner.type} ${owner.id}` : "";
  const [work, setWork] = useState(NOBODY);
  const { ticked, profession: chosen, isAsked } = work.id === key ? work : NOBODY;
  const change = (part: Partial<typeof NOBODY>) => setWork({ ticked, profession: chosen, isAsked, ...part, id: key });

  const checks = CHECKS[owner?.type ?? "user"];
  const profession = chosen ?? guessProfession(found?.role ?? null, found?.profession ?? null);
  const name = found?.name ?? "";
  const isWaiting = found?.status === "pending";
  const isReady = async () => {
    if (found?.type === "user" && !profession) {
      change({ isAsked: true });
      return false;
    }
    const left = checks.filter((check) => !ticked.includes(check));
    return (
      !left.length ||
      confirm({
        title: "Approve without every check?",
        message: `Not ticked: ${left.map((check) => check[0].toLowerCase() + check.slice(1)).join(", ")}.`,
        confirmLabel: "Approve",
        cancelLabel: "Go back",
      })
    );
  };
  const save = (isApproved: boolean) => (note: string) => decideKyc(owner!, isApproved, note, found?.type === "user" ? profession : null);
  const { decision, asks } = useDecision({
    id: key,
    noteLabel: `Note to ${found?.type === "user" ? "the person" : "its owner"}`,
    answers: isWaiting
      ? [
          { label: "Reject", kind: "danger", needsNote: true, save: save(false), said: `${name} hears what to change` },
          { label: "Approve", kind: "main", check: isReady, save: save(true), said: `${name} is verified` },
        ]
      : [],
    onDecided,
  });

  if (!owner) return { record: null };
  if (!found) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }
  return {
    record: {
      id: key,
      picture: isPhone ? undefined : <Avatar name={name} color={found.color} imageUrl={found.imageUrl} size={44} />,
      title: name,
      place: isPhone ? undefined : found.note,
      when: isPhone ? (isWaiting ? place : found.note) : undefined,
      status: isWaiting ? undefined : <Tag {...statusWord("kyc", found.status)} />,
      stage: <DocumentStage key={key} owner={owner} />,
      aside: <DetailRows details={factsOf(found)} />,
      body: isWaiting ? (
        <>
          {found.type === "user" ? (
            <SelectField
              label="Verify as"
              help="It decides what they can do here."
              error={isAsked && !profession ? "Choose what this person is." : undefined}
              value={profession}
              options={PROFESSION_OPTIONS as { value: UserProfession; label: string }[]}
              onChange={(value) => change({ profession: value })}
            />
          ) : null}
          <Section title="Checks">
            <RowGroup>
              {checks.map((check) => (
                <Checkbox
                  key={check}
                  label={check}
                  isChecked={ticked.includes(check)}
                  onChange={(isOn) => change({ ticked: isOn ? [...ticked, check] : ticked.filter((one) => one !== check) })}
                />
              ))}
            </RowGroup>
          </Section>
        </>
      ) : found.reason ? (
        <Banner tone="red" icon="message-text-outline" title="What they read." text={found.reason} />
      ) : null,
      decision,
      followKey: asks,
    },
  };
}

function factsOf(found: KycCase): Detail[] {
  const isPerson = found.type === "user";
  const { ownerId, ownerName } = found;
  return [
    ...(isPerson
      ? [
          ...(found.status === "verified" ? [{ label: "Verified as", value: professionName(found.profession) }] : []),
          { label: "Facility", value: found.facilities.join(", ") || "None yet" },
        ]
      : [
          {
            label: "Owner",
            value: ownerId ? (
              <PersonLink id={ownerId} name={ownerName ?? "the owner"}>
                <Text tone="primary" className="font-semibold web:md:text-label">
                  {ownerName ?? "See who"}
                </Text>
              </PersonLink>
            ) : null,
          },
          { label: "Address", value: found.address },
        ]),
    { label: "Region", value: found.region },
    { label: isPerson ? "Licence number" : "Registration number", value: found.licenceNumber },
    { label: "Phone", value: found.phone ? <HiddenValue label="Phone" value={found.phone} /> : null },
    { label: "Email", value: found.email ? <HiddenValue label="Email" value={found.email} /> : null },
    { label: "Sent", value: found.sentAt ? formatShortDate(found.sentAt) : "" },
    ...(found.decidedAt ? [{ label: "Decided", value: formatShortDate(found.decidedAt) }] : []),
    ...(found.decidedAt && found.decidedBy ? [{ label: "By", value: found.decidedBy }] : []),
  ];
}
