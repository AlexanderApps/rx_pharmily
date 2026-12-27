import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import type { Owner } from "@/lib/private-files";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { PersonRow } from "@/shared/ui/person-row";
import { SearchField } from "@/shared/ui/search-field";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { ADMIN_HUB } from "../pages";
import { accountHref, accountType, fetchAccounts, peopleKeys, RESTRICTION_WORDS, type AccountItem, type AccountType } from "./api";
import { useAccountRecord, type AccountTab } from "./use-account-record";

type Params = { id?: string; type?: string; tab?: string };

const LIST = "/admin/people" as Href;
const TITLE = "People and accounts";

const VIEWS: { value: AccountType; label: string }[] = [
  { value: "user", label: "People" },
  { value: "facility", label: "Facilities" },
  { value: "organization", label: "Organizations" },
];

/** /admin/people is the list on a phone. /admin/people/record is one account, with the list beside it on a PC. */
export function PeopleScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, type } = useLocalSearchParams<Params>();
  if (!isPhone && !isOnRecord) return <Redirect href={accountHref()} />;
  if (isPhone && isOnRecord && !(id && accountType(type))) return <Redirect href={LIST} />;
  return <Accounts isOnRecord={isOnRecord} />;
}

function Accounts({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, type: typed, tab } = useLocalSearchParams<Params>();
  const named = accountType(typed);
  const [view, setView] = useState<AccountType>(named ?? "user");
  const [text, setText] = useState("");
  const search = useDebounced(text.trim(), 300);
  const list = usePagedList(peopleKeys.list(view, search), (cursor: Parameters<typeof fetchAccounts>[2], signal) =>
    fetchAccounts(view, search, cursor, signal),
  );
  // Nobody's account opens by itself: an admin picks the one they came for.
  const open: Owner | undefined = id && named ? { type: named, id } : undefined;
  const isOpen = (item: AccountItem) => item.id === open?.id;
  const { record, state } = useAccountRecord(open, tab === "rights" ? "rights" : "account", (next: AccountTab) =>
    router.setParams({ tab: next === "rights" ? next : undefined }),
  );
  const empty: StateViewProps = search
    ? { icon: "account-search-outline", title: "Nobody found", text: "Try fewer letters, or the email." }
    : { icon: "account-group-outline", title: "Nobody here yet", text: "Accounts show here by name." };
  return (
    <ListAndRecord
      page={{ title: TITLE, back: isPhone && isOnRecord ? { label: TITLE, href: LIST } : ADMIN_HUB }}
      listLabel={TITLE}
      listHeader={
        <>
          <ViewTabs
            label="Show"
            views={VIEWS}
            value={view}
            onChange={(value) => {
              setView(value);
              if (!isPhone) router.setParams({ type: undefined, id: undefined, tab: undefined });
            }}
          />
          <SearchField label="Search by name or email" value={text} onChange={setText} />
        </>
      }
      list={
        <PagedListView
          list={list}
          keyOf={(item) => item.id}
          empty={empty}
          isFlat
          renderItem={(item) => (
            <PersonRow
              name={item.name}
              color={item.color}
              imageUrl={item.imageUrl}
              note={item.note}
              tag={item.restriction === "none" ? undefined : <Tag {...RESTRICTION_WORDS[item.restriction]} />}
              hasLine
              isSelected={isOpen(item)}
              href={accountHref(item)}
            />
          )}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={{ icon: "account-search-outline", title: "Pick an account", text: "Look someone up by name or email, to see what they did and what they may do." }}
    />
  );
}
