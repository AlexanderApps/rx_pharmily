import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { confirm } from "@/shared/hooks/use-confirm";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/detail-grid";
import type { IconName } from "@/shared/ui/icon";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { RowGroup } from "@/shared/ui/row-group";
import { Section } from "@/shared/ui/section";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatDate, whenInText } from "@/shared/utils/format-date";
import { ReasonSheet } from "../reason-sheet";
import { useAct } from "../use-act";
import { writeTo } from "../write-to";
import { RESTRICTION_WORDS, restrictAccount, useAccountCase, type AccountCase } from "./api";
import { SuspendSheet } from "./suspend-sheet";
import { useRights } from "./use-rights";

export type AccountTab = "account" | "rights";

type Asking = "suspend" | "ban" | "unverify";

interface Restrict {
  label: string;
  icon: IconName;
  isDanger?: boolean;
  onPress: () => void;
}

/** One account: who it is, what they did, what they may do, and how to restrict it. */
export function useAccountRecord(
  owner: Owner | undefined,
  tab: AccountTab,
  onTab: (tab: AccountTab) => void,
): { record: RecordView | null; state?: ReactNode } {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isWide = layout === "pc" || layout === "large";
  const me = useMe();
  const act = useAct();
  const { data: account, error, refetch } = useAccountCase(owner);
  const rights = useRights(account);
  const [asking, setAsking] = useState<{ id: string; what: Asking } | null>(null);
  if (!owner) return { record: null };
  if (!account) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }

  const { id, type, name, color, imageUrl, what, createdAt, restriction, isVerified, accountRole } = account;
  const isPerson = type === "user";
  const isMe = isPerson && id === me.id;
  // Someone who runs RxPharmily can only be restricted by a superadmin.
  const why = isMe ? "This is your own account." : accountRole !== "user" && !me.isSuperadmin ? "Only a superadmin can restrict an admin." : null;
  const ask = (action: Asking) => setAsking({ id, what: action });
  const lift = async () => {
    const isSure = await confirm({
      title: restriction === "banned" ? "Lift the ban?" : "Lift the suspension?",
      message: isPerson ? `${name} can use the app again at once.` : `${name} can be used again at once.`,
      confirmLabel: "Lift it",
    });
    if (isSure) await act(() => restrictAccount(account, "lift"), `${name} can go on`);
  };
  const steps: Restrict[] = [
    ...(restriction === "none"
      ? [{ label: "Suspend for some days", icon: "clock-alert-outline", onPress: () => ask("suspend") } as const]
      : [{ label: restriction === "banned" ? "Lift the ban" : "Lift the suspension", icon: "lock-open-variant-outline", onPress: () => void lift() } as const]),
    ...(isVerified ? [{ label: "Withdraw verification", icon: "shield-off-outline", onPress: () => ask("unverify") } as const] : []),
    ...(restriction !== "banned" ? [{ label: "Ban for good", icon: "cancel", isDanger: true, onPress: () => ask("ban") } as const] : []),
  ];
  const restrict = why ? (
    <Text tone="faint">{why}</Text>
  ) : isWide ? (
    <Section title="Restrict this account">
      <View className="gap-2.5">
        {steps.map(({ label, icon, isDanger, onPress }) => (
          <Button key={label} kind={isDanger ? "danger" : "outline"} icon={icon} label={label} onPress={onPress} />
        ))}
      </View>
      <Text kind="help" tone="faint">
        They read your reason. Every step is kept in the history.
      </Text>
    </Section>
  ) : (
    <MenuGroup title="Restrict this account">
      {steps.map((step) => (
        <MenuRow key={step.label} {...step} />
      ))}
    </MenuGroup>
  );
  const sheet =
    asking?.id !== id ? null : asking.what === "suspend" ? (
      <SuspendSheet account={account} onClose={() => setAsking(null)} />
    ) : asking.what === "ban" ? (
      <ReasonSheet
        title={`Ban ${name}?`}
        note={isPerson ? "They can’t use the app any more, until an admin lifts it." : "Nobody can post or answer for it any more, until an admin lifts it."}
        label="Why? They read this."
        button="Ban"
        save={(reason) => restrictAccount(account, "ban", reason)}
        said={`${name} is banned`}
        onClose={() => setAsking(null)}
      />
    ) : (
      <ReasonSheet
        title="Withdraw the verification?"
        note={
          isPerson
            ? "They can go on as someone who isn’t verified, and send their documents again. The role that came with it goes too."
            : "It can be used as one that isn’t verified. Its documents can be sent again."
        }
        label="Why? They read this."
        button="Withdraw it"
        save={(reason) => restrictAccount(account, "unverify", reason)}
        said={`${name} isn’t verified any more`}
        onClose={() => setAsking(null)}
      />
    );

  const isRights = isPerson && tab === "rights";
  const actions: PageAction[] = isPerson && !isMe ? [{ label: "Write to them", icon: "chat-outline", kind: "icon", onPress: () => writeTo(id) }] : [];
  return {
    record: {
      id: `${type} ${id}`,
      picture: <Avatar name={name} color={color} imageUrl={imageUrl} size={64} />,
      title: name,
      place: what,
      when: isPhone ? undefined : `here since ${formatDate(createdAt)}`,
      status: <Tag {...RESTRICTION_WORDS[restriction]} />,
      actions,
      lead: (
        <>
          {isPerson ? (
            <ViewTabs<AccountTab>
              label="About this person"
              views={[
                { value: "account", label: "Account" },
                { value: "rights", label: "What they may do" },
              ]}
              value={tab}
              onChange={onTab}
            />
          ) : null}
          {restriction !== "none" ? (
            <Banner
              tone={RESTRICTION_WORDS[restriction].tone}
              icon={RESTRICTION_WORDS[restriction].icon}
              title={restriction === "banned" ? "Banned." : `Suspended until ${account.until ? whenInText(account.until) : "an admin lifts it"}.`}
              text={account.reason ?? undefined}
            />
          ) : null}
        </>
      ),
      aside: isWide ? (isRights ? rights.aside : restrict) : undefined,
      body: isRights ? (
        <>
          {isWide ? null : rights.aside}
          {rights.body}
        </>
      ) : (
        <>
          <DetailGrid details={account.facts} />
          <Did counts={account.counts} />
          <History account={account} />
          {isWide ? null : restrict}
          {sheet}
        </>
      ),
      decision: isRights ? rights.decision : undefined,
    },
  };
}

function Did({ counts }: Pick<AccountCase, "counts">) {
  return (
    <Section title="What they did here">
      <View className="flex-row flex-wrap gap-2.5">
        {counts.map(({ label, count }) => (
          <View key={label} className="min-w-[40%] grow basis-0 rounded-xl border border-line px-3 py-2.5 lg:min-w-[76px]">
            <Text kind="section" className="tabular-nums">
              {count.toLocaleString("en")}
            </Text>
            <Text kind="help" tone="faint">
              {label}
            </Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

function History({ account: { history } }: { account: AccountCase }) {
  return (
    <Section title="History">
      <RowGroup>
        {history.map(({ id, at, title, note }) => (
          <View key={id} className="flex-row gap-3 py-2.5">
            <Text tone="faint" className="w-[92px] tabular-nums">
              {formatDate(at)}
            </Text>
            <View className="min-w-0 flex-1">
              <Text kind="strong">{title}</Text>
              {note ? (
                <Text kind="help" tone="faint">
                  {note}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </RowGroup>
    </Section>
  );
}
