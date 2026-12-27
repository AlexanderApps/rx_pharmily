import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe, type Permission } from "@/features/auth/me";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { FormSection } from "@/shared/layout/form-page";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Icon, type IconName } from "@/shared/ui/icon";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { SearchField } from "@/shared/ui/search-field";
import { StateView } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { Answers, GuideTiles } from "./answers";
import { askedHref, fetchAsked, helpKeys, useFaq, type AskedItem } from "./api";
import { AskDialog, askedType } from "./ask";
import { EmergencyNote } from "./emergency";
import { fits, GUIDE } from "./guide";
import { ASKED, type AskedType } from "./words";

type Params = {
  /** The form that is open, on a PC. */
  ask?: string;
};

interface Way {
  type: AskedType;
  icon: IconName;
  tone: "link" | "mediscope" | "amber";
  tile: string;
  note: string;
  needs?: Permission;
}

const WAYS: Way[] = [
  { type: "question", icon: "pill", tone: "link", tile: "bg-linkTint", note: "About a medicine: mixing, taking, side effects", needs: "help.ask_pharmacist" },
  { type: "advice", icon: "account-tie-outline", tone: "mediscope", tile: "bg-mediscopeTint", note: "For your facility or career, from someone experienced", needs: "help.consult_request" },
  { type: "report", icon: "flag-outline", tone: "amber", tile: "bg-amberTint", note: "A problem in the app, a person or a post" },
];

export const useWays = () => {
  const me = useMe();
  return WAYS.filter(({ needs }) => !needs || can(me, needs));
};

export function HelpScreen() {
  return (
    <FeatureGate feature="RxHelp" title="RxHelp">
      <Help />
    </FeatureGate>
  );
}

function Help() {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const { ask } = useLocalSearchParams<Params>();
  const { id: userId } = useMe();
  const ways = useWays();
  const [text, setText] = useState("");
  const faq = useFaq();
  const asked = usePagedList(helpKeys.list(userId, null), (cursor, signal) => fetchAsked(userId, null, cursor, signal));

  const search = text.trim();
  const answers = (faq.data ?? []).filter(({ question, answer }) => fits([question, answer], search));
  const topics = GUIDE.filter(({ label, lines }) => fits([label, ...lines], search));
  const open = (type: AskedType) => (isPhone ? router.push(`/help/ask?type=${type}` as Href) : router.setParams({ ask: type }));

  const searchField = <SearchField label="Search the answers" value={text} onChange={setText} />;
  const waysCard = <Ways ways={ways} onOpen={open} />;
  const nothing =
    search && !!faq.data && !answers.length && !topics.length ? (
      <StateView
        icon="magnify"
        title={`Nothing about “${search}”`}
        text="Try other words, or ask someone."
        action={{ label: "Clear search", kind: "outline", onPress: () => setText("") }}
      />
    ) : null;
  const answersCard = <Answers items={answers} faq={faq} isSearching={!!search} />;
  const guide = topics.length ? <GuideTiles topics={topics} /> : null;

  return (
    <Page title="RxHelp">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={`gap-4 p-4 pb-8 web:md:p-6 web:md:pt-5 ${layout === "tablet" || isPhone ? "" : "flex-row items-start"}`}
      >
        {isPhone || layout === "tablet" ? (
          <>
            {searchField}
            {search ? (
              <>
                {nothing ?? answersCard}
                {guide}
              </>
            ) : (
              <>
                <EmergencyNote />
                {waysCard}
                {isPhone ? <AskedLink items={asked.items} hasMore={asked.hasMore} /> : <LastAsked items={asked.items} />}
                {answersCard}
                {guide}
              </>
            )}
          </>
        ) : (
          <>
            <View className="min-w-0 flex-1 gap-4">
              {searchField}
              {nothing ?? answersCard}
              {guide}
            </View>
            <View className="w-[320px] gap-4">
              <EmergencyNote />
              {waysCard}
              <LastAsked items={asked.items} />
            </View>
          </>
        )}
      </ScrollView>
      {isPhone ? null : <AskDialog type={ways.find(({ type }) => type === askedType(ask))?.type} onClose={() => router.setParams({ ask: undefined })} />}
    </Page>
  );
}

function Ways({ ways, onOpen }: { ways: Way[]; onOpen: (type: AskedType) => void }) {
  const isPhone = useLayout() === "phone";
  const rows = ways.map(({ type, icon, tone, tile, note }) => (
    <Pressable
      key={type}
      role="button"
      aria-label={`${ASKED[type].title}. ${note}`}
      onPress={() => onOpen(type)}
      className="min-h-[70px] flex-row items-center gap-3 px-3.5 py-2.5 hover:bg-sunken active:bg-sunken web:md:-mx-2 web:md:rounded-lg web:md:px-2"
    >
      <View className={`h-10 w-10 items-center justify-center rounded-xl web:md:h-9 web:md:w-9 web:md:rounded-[10px] ${tile}`}>
        <Icon name={icon} size={20} tone={tone} />
      </View>
      <View className="min-w-0 flex-1">
        <Text kind="strong">{ASKED[type].title}</Text>
        <Text kind="help" tone="faint">
          {note}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} tone="faint" />
    </Pressable>
  ));
  return isPhone ? (
    <MenuGroup title="Ask someone">{rows}</MenuGroup>
  ) : (
    <FormSection title="Ask someone">
      <View className="-mt-1.5">{rows}</View>
    </FormSection>
  );
}

/** One line on a phone, once there is something to see. */
function AskedLink({ items, hasMore }: { items: AskedItem[]; hasMore: boolean }) {
  if (!items.length) return null;
  return (
    <MenuGroup>
      <MenuRow
        icon="comment-question-outline"
        label="What you asked"
        value={`${items.length}${hasMore ? "+" : ""}`}
        href={"/help/asked" as Href}
      />
    </MenuGroup>
  );
}

function LastAsked({ items }: { items: AskedItem[] }) {
  if (!items.length) return null;
  return (
    <FormSection title="What you asked" action={<TextLink label="See all" href={askedHref()} />}>
      <View className="-mt-1.5">
        {items.slice(0, 3).map((item, index) => (
          <View key={`${item.type} ${item.id}`} className={index ? "border-t border-line" : ""}>
            <Tappable
              href={askedHref(item.type, item.id)}
              label={`${ASKED[item.type].label}, ${item.title}`}
              className="-mx-2 rounded-lg px-2 py-2.5"
              tapClassName="hover:bg-sunken active:bg-press"
            >
              <View className="flex-row items-center gap-2">
                <Text kind="help" tone="faint" className="mr-auto">
                  {ASKED[item.type].label}
                </Text>
                <Tag {...statusWord(item.type, item.status)} />
              </View>
              <Text kind="strong" numberOfLines={2}>
                {item.title}
              </Text>
            </Tappable>
          </View>
        ))}
      </View>
    </FormSection>
  );
}
