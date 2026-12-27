import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { IconTile } from "@/shared/ui/icon-tile";
import { MenuButton } from "@/shared/ui/menu-button";
import { RowGroup } from "@/shared/ui/row-group";
import { SearchField } from "@/shared/ui/search-field";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Cell, HeadCell, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { formatDate } from "@/shared/utils/format-date";
import { timeAgoInText, timeAgoLabel } from "@/shared/utils/time-ago";
import { ADMIN_HUB } from "../pages";
import { ReasonSheet } from "../reason-sheet";
import { useAct } from "../use-act";
import { disconnectErp, erpKeys, fetchErpConnections, fetchErpRequests, isQuiet, rejectErp, type ErpConnection, type ErpRequest } from "./api";
import { ConnectSheet } from "./connect-sheet";

/** ERPNext sites that want to connect, and the facilities that are. */
export function ErpScreen() {
  const act = useAct();
  const requests = useQuery({ queryKey: erpKeys.requests, queryFn: ({ signal }) => fetchErpRequests(signal) });
  const connections = useQuery({ queryKey: erpKeys.connections, queryFn: ({ signal }) => fetchErpConnections(signal) });
  const [connecting, setConnecting] = useState<ErpRequest | null>(null);
  const [rejecting, setRejecting] = useState<ErpRequest | null>(null);
  const error = requests.error ?? connections.error;
  const isLoaded = requests.data && connections.data;

  const disconnect = async ({ id, name }: ErpConnection) => {
    const isSure = await confirm({
      title: `Disconnect ${name}?`,
      message: "Its ERPNext can’t send prices or read requests any more. It can ask to connect again.",
      confirmLabel: "Disconnect",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (isSure) await act(() => disconnectErp(id), `${name} is disconnected`);
  };
  return (
    <Page title="ERP connections" subtitle={requests.data?.length ? `${requests.data.length} waiting` : undefined} back={ADMIN_HUB}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-5 p-4 pb-8 web:md:gap-4 web:md:p-6">
        {isLoaded ? (
          <>
            <Block title="Wants to connect">
              {requests.data.length ? (
                requests.data.map((request) => (
                  <RequestRow key={request.id} request={request} onConnect={() => setConnecting(request)} onReject={() => setRejecting(request)} />
                ))
              ) : (
                <Text tone="faint" className="py-1 web:md:px-[18px] web:md:py-4">
                  Nobody is waiting. A facility asks from its own ERPNext.
                </Text>
              )}
            </Block>
            <Connected connections={connections.data} onDisconnect={disconnect} />
            <Text kind="help" tone="faint">
              A connected facility sends its prices here by itself. It can only read and change its own.
            </Text>
          </>
        ) : error ? (
          <ErrorView
            error={toAppError(error)}
            onRetry={() => {
              void requests.refetch();
              void connections.refetch();
            }}
          />
        ) : (
          <RowsSkeleton />
        )}
      </ScrollView>
      {connecting ? (
        <ConnectSheet request={connecting} connected={(connections.data ?? []).map(({ id }) => id)} onClose={() => setConnecting(null)} />
      ) : null}
      {rejecting ? (
        <ReasonSheet
          title="Reject this connection?"
          note={`${rejecting.email} reads why in its ERPNext.`}
          button="Reject"
          save={(reason) => rejectErp(rejecting.id, reason)}
          said="They read why in their ERPNext"
          onClose={() => setRejecting(null)}
        />
      ) : null}
    </Page>
  );
}

/** A heading with cards under it on a phone, and one card on a PC. */
function Block({ title, tools, children }: { title: string; tools?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-2.5 web:md:gap-0 web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface">
      <View className="gap-2.5 web:md:min-h-[46px] web:md:flex-row web:md:items-center web:md:justify-between web:md:border-b web:md:border-line web:md:px-[18px] web:md:py-1.5">
        <Text kind="strong" role="heading" aria-level={2}>
          {title}
        </Text>
        {tools}
      </View>
      {children}
    </View>
  );
}

function RequestRow({ request: { email, site, createdAt, suggested }, onConnect, onReject }: { request: ErpRequest; onConnect: () => void; onReject: () => void }) {
  const isPhone = useLayout() === "phone";
  const note = [site, `asked ${timeAgoInText(createdAt)}`, ...(isPhone ? [] : ["email confirmed, terms accepted"])].filter(Boolean).join(isPhone ? ", " : " · ");
  const match = suggested ? `Same email as ${suggested.name}` : "No facility has this email";
  const buttons = (
    <>
      <Button kind="danger" label="Reject" isWide="phone" onPress={onReject} />
      <Button label="Connect" isWide="phone" onPress={onConnect} />
    </>
  );
  if (isPhone) {
    return (
      <Card className="gap-2 p-3.5">
        <View>
          <Text kind="strong">{email}</Text>
          <Text kind="help" tone="faint">
            {note}
          </Text>
        </View>
        <Text kind="help" tone="quiet">
          {match}
        </Text>
        <View className="flex-row gap-2.5 pt-1">{buttons}</View>
      </Card>
    );
  }
  return (
    <View className="flex-row flex-wrap items-center gap-3 border-b border-line px-[18px] py-3 last:border-b-0">
      <IconTile icon="link-variant" tone="purple" />
      <View className="min-w-[200px] flex-1">
        <Text kind="strong">{email}</Text>
        <Text kind="help" tone="faint">
          {note}
        </Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <Icon name={suggested ? "check-circle-outline" : "help-circle-outline"} size={18} tone={suggested ? "green" : "faint"} />
        <Text kind="help" tone="quiet">
          {match}
        </Text>
      </View>
      <View className="flex-row gap-2.5">{buttons}</View>
    </View>
  );
}

const pricesText = (lastPrices: string | null) => (lastPrices ? timeAgoLabel(lastPrices) : "None yet");

function Connected({ connections, onDisconnect }: { connections: ErpConnection[]; onDisconnect: (connection: ErpConnection) => Promise<void> }) {
  const isPhone = useLayout() === "phone";
  const [text, setText] = useState("");
  const wanted = text.trim().toLowerCase();
  const shown = connections.filter(({ name, email }) => `${name} ${email}`.toLowerCase().includes(wanted));
  const search = (
    <View className="web:md:w-[260px]">
      <SearchField label="Search facilities" value={text} onChange={setText} />
    </View>
  );
  const none = (
    <Text tone="faint" className="py-1 web:md:px-[18px] web:md:py-4">
      {wanted ? "No connected facility has this name." : "No facility is connected yet."}
    </Text>
  );
  return (
    <Block title="Connected facilities" tools={connections.length ? search : undefined}>
      {!shown.length ? (
        none
      ) : isPhone ? (
        <RowGroup>
          {shown.map((one) => (
            <View key={one.id} className="min-h-[60px] flex-row items-center gap-2 py-2">
              <View className="min-w-0 flex-1">
                <Text kind="strong">{one.name}</Text>
                <Text kind="help" tone={isQuiet(one.lastPrices) ? "amber" : "faint"}>
                  {one.lastPrices ? `Last prices: ${timeAgoLabel(one.lastPrices)}` : "No prices yet"}
                </Text>
              </View>
              <MenuButton label={one.name} items={[{ label: "Disconnect", icon: "link-variant-off", isDanger: true, onPress: () => void onDisconnect(one) }]} />
            </View>
          ))}
        </RowGroup>
      ) : (
        <View role="table" aria-label="Connected facilities">
          <TableHead isInCard>
            <HeadCell label="Facility" grow={2.4} />
            <HeadCell label="Connected with" grow={2.4} />
            <HeadCell label="Since" grow={1.2} />
            <HeadCell label="Last prices" grow={1.2} />
            <HeadCell label="" width={110} isEnd />
          </TableHead>
          {shown.map((one, index) => (
            <TableRow key={one.id} isLast={index === shown.length - 1}>
              <Cell grow={2.4}>
                <Text kind="strong" numberOfLines={2}>
                  {one.name}
                </Text>
              </Cell>
              <Cell grow={2.4}>{one.email}</Cell>
              <Cell grow={1.2}>{formatDate(one.since)}</Cell>
              <Cell grow={1.2}>
                <Text tone={isQuiet(one.lastPrices) ? "amber" : one.lastPrices ? "text" : "faint"} className={isQuiet(one.lastPrices) ? "font-semibold" : ""}>
                  {pricesText(one.lastPrices)}
                </Text>
              </Cell>
              <Cell width={110} isEnd>
                <Button kind="plain" label="Disconnect" onPress={() => onDisconnect(one)} />
              </Cell>
            </TableRow>
          ))}
        </View>
      )}
    </Block>
  );
}
