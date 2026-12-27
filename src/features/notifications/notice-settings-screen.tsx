import { useMutation, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { SettingsPage } from "@/features/settings/settings-page";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Text } from "@/shared/ui/text";
import { saveChoices } from "./api";
import { CHOICES, type ChoiceGroup } from "./choices";
import { hiddenKindsKey, useHiddenKinds, useRefreshNotices } from "./use-notices";

/** What someone hears about. Each switch is saved as it is turned, here and on their phones. */
export function NoticeSettingsScreen() {
  const me = useMe();
  const layout = useLayout();
  const client = useQueryClient();
  const refresh = useRefreshNotices();
  const { data: hidden, error, refetch } = useHiddenKinds();
  const key = hiddenKindsKey(me.id);

  const { mutate } = useMutation({
    // One after the other, or an older answer could undo a later switch.
    scope: { id: "notification-settings" },
    mutationFn: ({ kinds, isOn }: { kinds: string[]; isOn: boolean }) => saveChoices(me.id, kinds, isOn),
    onMutate: async ({ kinds, isOn }) => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<string[]>(key, (before = []) => [...before.filter((kind) => !kinds.includes(kind)), ...(isOn ? [] : kinds)]);
    },
    onError: (failure) => toast.error(`Not saved. ${toAppError(failure).message}`),
    onSettled: refresh,
  });

  const groups = CHOICES.filter(({ feature }) => !feature || me.features.includes(feature)).map((group) => ({
    ...group,
    choices: group.choices.filter(({ isForAdmins }) => !isForAdmins || me.isAdmin),
  }));
  const isOn = (kinds: string[]) => !kinds.every((kind) => hidden?.includes(kind));
  const all = groups.flatMap((group) => group.choices.flatMap((choice) => choice.kinds));
  const areAllOff = !isOn(all);

  const card = (group: ChoiceGroup) => (
    <GroupCard key={group.label} group={group} isOn={isOn} onChange={(kinds, next) => mutate({ kinds, isOn: next })} />
  );
  // Two columns that are about as long as each other.
  const isWide = layout !== "phone" && layout !== "tablet";
  const [left, right] = inTwo(groups);
  return (
    <SettingsPage
      at="notifications"
      title="Notifications"
      note="Changes save by themselves."
      phoneNote="Changes save by themselves"
      headAction={
        hidden ? (
          <Button
            kind="outline"
            label={areAllOff ? "Turn all on" : "Turn all off"}
            onPress={() => mutate({ kinds: all, isOn: areAllOff })}
          />
        ) : undefined
      }
    >
      {!hidden ? (
        error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />
      ) : isWide ? (
        <View className="flex-row items-start gap-4">
          <View className="min-w-0 flex-1 gap-4">{left.map(card)}</View>
          <View className="min-w-0 flex-1 gap-4">{right.map(card)}</View>
        </View>
      ) : (
        groups.map(card)
      )}
    </SettingsPage>
  );
}

function inTwo(groups: ChoiceGroup[]): [ChoiceGroup[], ChoiceGroup[]] {
  const columns: [ChoiceGroup[], ChoiceGroup[]] = [[], []];
  const heights = [0, 0];
  for (const group of groups) {
    const at = heights[0] <= heights[1] ? 0 : 1;
    columns[at].push(group);
    heights[at] += group.choices.length + 1;
  }
  return columns;
}

interface GroupCardProps {
  group: ChoiceGroup;
  isOn: (kinds: string[]) => boolean;
  onChange: (kinds: string[], isOn: boolean) => void;
}

/** Its name stands above the card on a phone, and in it on a PC. */
function GroupCard({ group: { label, app, icon, choices }, isOn, onChange }: GroupCardProps) {
  return (
    <View role="group" aria-label={label} className="gap-2 web:md:gap-0 web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface">
      <View className="flex-row items-center gap-2.5 web:md:min-h-[44px] web:md:px-4">
        <Icon name={icon} size={18} tone={app ?? "quiet"} />
        <Text kind="label" role="heading" aria-level={3} tone="quiet" className="web:md:font-semibold web:md:text-text">
          {label}
        </Text>
      </View>
      <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
        {choices.map(({ label: name, help, kinds }, index) => (
          <View key={name} className={`web:md:border-t web:md:border-line web:md:px-4 ${index ? "border-t border-line" : ""}`}>
            <SwitchRow label={name} help={help} isOn={isOn(kinds)} onChange={(next) => onChange(kinds, next)} />
          </View>
        ))}
      </View>
    </View>
  );
}
