import { router, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { BrowseAndPanel, type Views } from "@/shared/layout/browse-and-panel";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { FilterGroup } from "@/shared/ui/filter-group";
import { noMatch } from "@/shared/ui/list-head";
import { NoticeRow } from "@/shared/ui/notice-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { byDay, type NoticeDay } from "./by-day";
import { NOTICE_SECTIONS } from "./kinds";
import { usePushOffer } from "./push";
import { useNotices } from "./use-notices";

const SECTION_LABELS = NOTICE_SECTIONS.map((section) => section.label);

/** Everything this person was told, by day. A phone has one row of chips, and a PC both filters. */
export function NoticesScreen() {
  const isPhone = useLayout() === "phone";
  const [isNew, setIsNew] = useState(false);
  const [sections, setSections] = useState<string[]>([]);
  const { list, newCount, readOne, readAll, remove } = useNotices({ isNew, sections });
  const { canOffer, turnOn } = usePushOffer();
  const clear = () => {
    setIsNew(false);
    setSections([]);
  };

  const states = [
    { value: "all", label: "All" },
    { value: "new", label: newCount && !isPhone ? `New (${newCount})` : "New" },
  ];
  const views: Views = isPhone
    ? {
        options: [...states, ...NOTICE_SECTIONS.map(({ id, label }) => ({ value: id, label }))],
        value: isNew ? "new" : (sections[0] ?? "all"),
        onChange: (next) => {
          setIsNew(next === "new");
          setSections(NOTICE_SECTIONS.map(({ id }) => id).filter((id) => id === next));
        },
      }
    : { options: states, value: isNew ? "new" : "all", onChange: (next) => setIsNew(next === "new") };

  return (
    <BrowseAndPanel
      page={{
        title: "Notifications",
        subtitle: isPhone && newCount ? `${newCount} new` : undefined,
        status: newCount ? <Tag label={`${newCount} new`} tone="blue" icon="bell-ring-outline" /> : undefined,
        back: isPhone ? { label: "Home", href: "/" as Href } : undefined,
        actions: [
          ...(newCount ? [{ label: "Mark all read", icon: "check-all", hasIcon: true, onPress: readAll } as const] : []),
          {
            label: "Settings",
            icon: "cog-outline",
            hasIcon: true,
            onPress: () => router.push("/settings/notifications" as Href),
          },
        ],
      }}
      views={views}
      filters={
        isPhone
          ? undefined
          : {
              count: sections.length,
              onClear: () => setSections([]),
              body: (
                <FilterGroup
                  label="About"
                  options={SECTION_LABELS}
                  chosen={NOTICE_SECTIONS.filter(({ id }) => sections.includes(id)).map(({ label }) => label)}
                  onChange={(labels) =>
                    setSections(NOTICE_SECTIONS.filter(({ label }) => labels.includes(label)).map(({ id }) => id))
                  }
                />
              ),
            }
      }
      panel={null}
      onClosePanel={nothing}
    >
      <PagedListView
        list={{ ...list, items: byDay(list.items) }}
        count={list.items.length}
        keyOf={(day) => day.label}
        header={
          canOffer ? (
            <View className="web:md:max-w-[840px] web:md:pb-5">
              <Banner
                tone="blue"
                icon="bell-ring-outline"
                title="Hear about new ones at once"
                text="Also when RxPharmily isn't open."
                action={{ label: "Turn on", onPress: () => void turnOn() }}
                isTall
              />
            </View>
          ) : undefined
        }
        empty={
          sections.length
            ? noMatch("notifications", clear, "Try other sections, or show all.")
            : isNew
              ? {
                  icon: "check-all",
                  title: "Nothing new",
                  text: "You have seen them all.",
                  action: { label: "Show all", kind: "outline", onPress: clear },
                }
              : { icon: "bell-outline", title: "No notifications yet", text: "Quotes, claims and replies will show here." }
        }
        renderItem={(day) => <Day day={day} onRead={readOne} onRemove={remove} />}
      />
    </BrowseAndPanel>
  );
}

const nothing = () => {};

interface DayProps {
  day: NoticeDay;
  onRead: (id: string) => void;
  onRemove: (id: string) => Promise<unknown>;
}

function Day({ day, onRead, onRemove }: DayProps) {
  return (
    <View className="gap-2 pb-2 web:md:max-w-[840px] web:md:pb-5">
      <Text kind="strong" tone="quiet" role="heading" aria-level={2} className="web:md:!text-text">
        {day.label}
      </Text>
      <View className="overflow-hidden rounded-2xl border border-line bg-card web:md:rounded-xl">
        {day.notices.map(({ id, title, body, app, icon, isNew, time, href }, index) => (
          <NoticeRow
            key={id}
            {...{ title, app, icon, isNew, time, href }}
            note={body}
            isLast={index === day.notices.length - 1}
            onPress={isNew ? () => onRead(id) : undefined}
            onRemove={() => onRemove(id).catch(nothing)}
          />
        ))}
      </View>
    </View>
  );
}
