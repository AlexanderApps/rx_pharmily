import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { FollowScroll } from "@/shared/ui/follow-scroll";
import { FilterButton, type Filters } from "@/shared/ui/filter-button";
import { IconButton } from "@/shared/ui/icon-button";
import { MenuButton } from "@/shared/ui/menu-button";
import { RadioList } from "@/shared/ui/radio-list";
import { SidePanel } from "@/shared/ui/side-panel";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { Page } from "./page";
import { PhoneFoot } from "./phone-bar";
import { actionsFor, toMenuItem, type PageAction, type PageInfo } from "./page-info";
import { useLayout } from "./use-layout";

export interface PanelView {
  code: string;
  title: string;
  /** Under the code on a phone: "Posted 2 hours ago". */
  when?: string;
  /** The title is a sentence that the body shows in full on a phone, so the code goes on top there. */
  isTitleInBody?: boolean;
  /** The main button goes to the bottom, small ones beside the title. */
  actions: PageAction[];
  body: ReactNode;
  /** Which one it is, when the code and title don't say so. */
  id?: string;
  /** Instead of the code and title on a PC, such as who wrote it. */
  head?: ReactNode;
  /** Instead of the main button, always in view, such as a field for a comment. */
  foot?: ReactNode;
  /** Goes to the end of the body when it changes. */
  followKey?: number;
}

/** Which of a section's lists is shown: Available, My donations, My claims. */
export interface Views {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

interface BrowseAndPanelProps {
  page: PageInfo;
  filters?: Filters;
  /** The search field. */
  search?: ReactNode;
  /** At the end of the row: how many there are, and the order. */
  tools?: ReactNode;
  /** Under the search, or on top of the filters where those have their own column. */
  views?: Views;
  children: ReactNode;
  panel: PanelView | null;
  onClosePanel: () => void;
}

/** Many things side by side, filters on the left and the open one on the right. */
export function BrowseAndPanel({ page, filters, search, tools, views, children, panel, onClosePanel }: BrowseAndPanelProps) {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const hasColumn = !!filters && (layout === "pc" || layout === "large");

  const main = actionsFor("pc", panel?.actions).filter((action) => !isSmall(action));
  const tabs =
    views && !hasColumn ? (
      <ViewTabs label="Show" views={views.options} value={views.value} onChange={views.onChange} />
    ) : null;

  if (isPhone && panel) {
    return (
      <Page
        title={panel.isTitleInBody ? panel.code : panel.title}
        subtitle={panel.isTitleInBody ? panel.when : panel.when ? `${panel.code} · ${panel.when}` : panel.code}
        back={{ label: page.title, href: page.back?.href ?? "/" }}
        actions={panel.actions}
      >
        <FollowScroll
          key={panel.id}
          followKey={panel.followKey}
          keyboardShouldPersistTaps="handled"
          className="flex-1"
          contentContainerClassName="gap-4 p-4 pb-6"
        >
          {panel.body}
        </FollowScroll>
        {panel.foot ? <PhoneFoot>{panel.foot}</PhoneFoot> : null}
      </Page>
    );
  }

  return (
    <Page {...page}>
      <View className="flex-1 flex-row">
        {hasColumn ? (
          <ScrollView className="max-w-[196px] shrink-0 grow-0 basis-[196px]" contentContainerClassName="gap-4 py-5 pl-6 pr-5">
            {views ? <RadioList label="Show" {...views} /> : null}
            {filters.body}
          </ScrollView>
        ) : null}
        <View className={`min-w-0 flex-1 ${hasColumn ? "" : "web:md:pl-6"}`}>
          <View className={`gap-3 px-4 web:md:px-0 web:md:pr-5 web:md:pt-5 ${search || tabs ? "py-3 web:md:pb-3" : ""}`}>
            <View className="flex-row items-center gap-2.5">
              {search ? (
                <View className="min-w-0 flex-1 web:md:max-w-[360px]">{search}</View>
              ) : (
                <View className="min-w-0 flex-1">{tabs}</View>
              )}
              {filters && !hasColumn ? <FilterButton {...filters} /> : null}
              {tools ? <View className="hidden web:md:ml-auto web:md:flex web:md:flex-row web:md:items-center web:md:gap-3">{tools}</View> : null}
            </View>
            {search ? tabs : null}
          </View>
          <View className="min-h-0 flex-1 web:md:pr-5">{children}</View>
        </View>
        {panel ? (
          <SidePanel
            code={panel.isTitleInBody && panel.when ? `${panel.code} · ${panel.when}` : panel.code}
            title={panel.title}
            id={panel.id}
            head={panel.head}
            followKey={panel.followKey}
            onClose={onClosePanel}
            tools={<PanelTools code={panel.code} actions={actionsFor("pc", panel.actions).filter(isSmall)} />}
            footer={panel.foot ?? (main.length ? <PanelButtons actions={main} /> : undefined)}
          >
            {panel.body}
          </SidePanel>
        ) : null}
      </View>
    </Page>
  );
}

const isSmall = ({ kind }: PageAction) => kind === "icon" || kind === "menu";

function PanelTools({ code, actions }: { code: string; actions: PageAction[] }) {
  const menu = actions.filter((action) => action.kind === "menu");
  return (
    <>
      {actions
        .filter((action) => action.kind === "icon")
        .map(({ label, icon, onPress, isOn }) => (
          <IconButton key={label} icon={icon} label={label} onPress={onPress} isOn={isOn} />
        ))}
      {menu.length ? <MenuButton label={code} items={menu.map(toMenuItem)} /> : null}
    </>
  );
}

function PanelButtons({ actions }: { actions: PageAction[] }) {
  const locked = actions.find((action) => action.lockedReason)?.lockedReason;
  return (
    <View className="gap-2.5">
      {locked ? <Banner tone="grey" icon="lock-outline" title={locked} /> : null}
      <View className="flex-row gap-2.5">
        {actions.map(({ label, kind, busyLabel, onPress, lockedReason }) => (
          <Button
            key={label}
            kind={kind === "danger" || kind === "outline" ? kind : "main"}
            label={label}
            busyLabel={busyLabel}
            onPress={onPress}
            isDisabled={!!lockedReason}
            isWide
          />
        ))}
      </View>
    </View>
  );
}
