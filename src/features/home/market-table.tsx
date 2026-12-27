import { View } from "react-native";
import { can, useMe } from "@/features/auth/me";
import type { PagedList } from "@/shared/hooks/use-paged-list";
import { AppLabel, APPS } from "@/shared/ui/app-label";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Cell, HeadCell, TableHead, type CellSize } from "@/shared/ui/table";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { MARKET_SECTIONS, type MarketEntry } from "./market";

const SIZES = {
  request: { grow: 5 },
  facility: { grow: 3 },
  closes: { width: 126 },
  action: { width: 84, isEnd: true },
} satisfies Record<string, CellSize>;

/** Every section's open records in one table on a PC. Its rows load as someone scrolls. */
export function MarketTable({ list, empty }: { list: PagedList<MarketEntry>; empty: StateViewProps }) {
  return (
    <View role="table" aria-label="Open in the marketplace" className="min-h-0 flex-1">
      {list.items.length ? (
        <TableHead isInCard>
          <HeadCell label="Request" {...SIZES.request} />
          <HeadCell label="Facility" {...SIZES.facility} />
          <HeadCell label="Closes" {...SIZES.closes} />
          <HeadCell label="Action" {...SIZES.action} />
        </TableHead>
      ) : (
        <View className="border-t border-line" />
      )}
      <PagedListView
        list={list}
        keyOf={(entry) => `${entry.app} ${entry.id}`}
        renderItem={(entry) => <Row entry={entry} />}
        empty={empty}
        isFlat
      />
    </View>
  );
}

function Row({ entry }: { entry: MarketEntry }) {
  const me = useMe();
  const { app, title, note, who, place, closes, createdAt, href } = entry;
  const section = MARKET_SECTIONS.find((one) => one.app === app);
  // The record is where it is done, and says so when this person has already answered.
  const action = section && can(me, section.permission) ? section.answer : "See";
  return (
    <View role="row" aria-label={title} className="min-h-[57px] flex-row items-center gap-3 border-b border-line px-[18px] py-2">
      <Tappable
        href={href}
        label={`${action}: ${APPS[app].label}, ${title}`}
        className="absolute inset-0"
        tapClassName="hover:bg-sunken active:bg-press"
      >
        {null}
      </Tappable>
      <Cell isShowOnly {...SIZES.request}>
        <Text kind="strong" numberOfLines={1} className="max-w-full">
          {title}
        </Text>
        <View className="max-w-full flex-row items-center gap-1">
          <AppLabel app={app} isPlain />
          <Text kind="help" tone="faint" numberOfLines={1} className="shrink">
            {`· ${note ? note.replace(/^Expires/, "expires") : `posted ${timeAgoInText(createdAt)}`}`}
          </Text>
        </View>
      </Cell>
      <Cell isShowOnly {...SIZES.facility}>
        <Text kind="label" numberOfLines={1} className="max-w-full">
          {who}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={1} className="max-w-full">
          {place}
        </Text>
      </Cell>
      <Cell isShowOnly {...SIZES.closes}>
        <Text kind="label" tone={closes?.isSoon ? "amber" : "text"} numberOfLines={1}>
          {closes?.end ?? "Open"}
        </Text>
      </Cell>
      <Cell isShowOnly {...SIZES.action}>
        <Text kind="label" tone="primary" numberOfLines={1} className="font-semibold">
          {action}
        </Text>
      </Cell>
    </View>
  );
}
