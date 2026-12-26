import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/icon-button";
import { Sheet } from "@/shared/ui/sheet";
import { SidePanel } from "@/shared/ui/side-panel";
import { Page } from "./page";
import type { PageAction, PageInfo } from "./page-info";
import { useLayout } from "./use-layout";

interface PanelView {
  code: string;
  title: string;
  /** Its main button, at the bottom of the panel and of the phone's screen. */
  actions: PageAction[];
  body: ReactNode;
}

interface BrowseAndPanelProps {
  page: PageInfo;
  filters?: {
    body: ReactNode;
    /** How many are set. */
    count: number;
    /** How many results they leave, for the phone's "Show 3". */
    found: number;
    onClear: () => void;
  };
  /** The search field. */
  search?: ReactNode;
  /** At the end of the row: how many there are, and the order. */
  tools?: ReactNode;
  /** Under the search on a phone, such as Available, My donations, My claims. */
  views?: ReactNode;
  children: ReactNode;
  panel: PanelView | null;
  onClosePanel: () => void;
}

/** Many things side by side, filters on the left and the open one on the right. */
export function BrowseAndPanel({ page, filters, search, tools, views, children, panel, onClosePanel }: BrowseAndPanelProps) {
  const layout = useLayout();
  const [isFiltering, setIsFiltering] = useState(false);
  const isPhone = layout === "phone";
  const hasColumn = !!filters && (layout === "pc" || layout === "large");

  if (isPhone && panel) {
    return (
      <Page
        title={panel.title}
        subtitle={panel.code}
        back={{ label: page.title, href: page.back?.href ?? "/" }}
        actions={panel.actions}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-6">
          {panel.body}
        </ScrollView>
      </Page>
    );
  }

  return (
    <Page {...page}>
      <View className="flex-1 flex-row">
        {hasColumn ? (
          <ScrollView className="max-w-[196px] shrink-0 grow-0 basis-[196px]" contentContainerClassName="gap-4 py-5 pl-6 pr-5">
            {filters.body}
          </ScrollView>
        ) : null}
        <View className={`min-w-0 flex-1 ${hasColumn ? "" : "web:md:pl-6"}`}>
          <View className="gap-3 px-4 py-3 web:md:px-0 web:md:pb-3 web:md:pr-5 web:md:pt-5">
            <View className="flex-row items-center gap-2.5">
              <View className="min-w-0 flex-1 web:md:max-w-[360px]">{search}</View>
              {filters && !hasColumn ? (
                isPhone ? (
                  <IconButton
                    icon="filter-variant"
                    label="Filter"
                    isFilled
                    badge={filters.count || undefined}
                    badgeNote="set"
                    onPress={() => setIsFiltering(true)}
                  />
                ) : (
                  <Button
                    kind="outline"
                    icon="filter-variant"
                    label={filters.count ? `Filter (${filters.count})` : "Filter"}
                    onPress={() => setIsFiltering(true)}
                  />
                )
              ) : null}
              {tools ? <View className="hidden web:md:ml-auto web:md:flex web:md:flex-row web:md:items-center web:md:gap-3">{tools}</View> : null}
            </View>
            {views ? <View className="web:md:hidden">{views}</View> : null}
          </View>
          <View className="min-h-0 flex-1 web:md:pr-5">{children}</View>
        </View>
        {panel ? (
          <SidePanel
            code={panel.code}
            title={panel.title}
            onClose={onClosePanel}
            footer={panel.actions.map(({ label, kind, busyLabel, onPress, lockedReason }) => (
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
          >
            {panel.body}
          </SidePanel>
        ) : null}
      </View>
      {filters && !hasColumn ? (
        <Sheet
          title="Filter"
          isOpen={isFiltering}
          onClose={() => setIsFiltering(false)}
          footer={
            <>
              <Button kind="outline" label="Clear" isWide="phone" onPress={filters.onClear} />
              <Button label={`Show ${filters.found}`} isWide="phone" onPress={() => setIsFiltering(false)} />
            </>
          }
        >
          <View className="gap-5 px-5 pb-2 pt-1">{filters.body}</View>
        </Sheet>
      ) : null}
    </Page>
  );
}
