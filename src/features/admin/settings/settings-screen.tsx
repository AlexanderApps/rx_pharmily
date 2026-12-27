import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { OtherScreen } from "@/features/account/other-screen";
import { APP_SETTINGS_KEY, useSettingValues } from "@/features/auth/app-settings";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { APP_VERSION } from "@/lib/app-version";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { confirm } from "@/shared/hooks/use-confirm";
import { Page } from "@/shared/layout/page";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { ADMIN_HUB } from "../pages";
import { useAct } from "../use-act";
import { daysError, toAdminSettings, versionError, versionToSave, type AdminSettings } from "./settings";

/** What counts for everyone at once. */
export function SettingsScreen() {
  const { isSuperadmin } = useMe();
  const { data, error, refetch } = useSettingValues(isSuperadmin);
  if (!isSuperadmin) return <OtherScreen />;
  return (
    <Page title="App settings" back={ADMIN_HUB}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-8 web:md:max-w-[910px] web:md:p-6">
        {data ? (
          <Settings settings={toAdminSettings(data)} />
        ) : error ? (
          <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
        ) : (
          <RowsSkeleton />
        )}
      </ScrollView>
    </Page>
  );
}

function Settings({ settings: { hasTitles, hasStars, days, oldest } }: { settings: AdminSettings }) {
  const me = useMe();
  const client = useQueryClient();
  const act = useAct();
  const [saving, setSaving] = useState<string | null>(null);
  const save = async (key: string, value: unknown, said: string) => {
    setSaving(key);
    const isSaved = await act(
      () => run("app setting", supabase.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString(), updated_by: me.id })),
      said,
    );
    if (isSaved) await client.invalidateQueries({ queryKey: APP_SETTINGS_KEY });
    setSaving(null);
    return isSaved;
  };
  return (
    <>
      <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-xl web:md:bg-surface web:md:px-[18px]">
        <SwitchRow
          label="Titles before names"
          help="“Dr. Ama Boateng” instead of “Ama Boateng”, on someone’s profile."
          isOn={hasTitles}
          isDisabled={saving === "show_user_title_in_brackets"}
          onChange={(isOn) => void save("show_user_title_in_brackets", isOn, isOn ? "Titles show now" : "Titles are hidden")}
        />
        <Line />
        <SwitchRow
          label="Stars"
          help="People can rate facilities, organizations and each other. When this is off, nobody sees stars."
          isOn={hasStars}
          isDisabled={saving === "show_ratings"}
          onChange={(isOn) => void save("show_ratings", isOn, isOn ? "Stars show now" : "Stars are hidden")}
        />
        <Line />
        <TypedSetting
          key={`days ${days}`}
          label="A MediScope search without a date"
          help="It closes by itself after this many days."
          saved={String(days)}
          unit="days"
          isNumber
          errorOf={daysError}
          onSave={(typed) => save("mediscope_default_deadline_days", Number(typed), "Saved")}
        />
        <Line />
        <TypedSetting
          key={`oldest ${oldest}`}
          label="Oldest version that still works"
          help="People on an older one only see that they have to update. Leave it empty to let everyone in."
          saved={oldest}
          errorOf={versionError}
          onSave={async (typed) => {
            const isSure =
              !typed.trim() ||
              (await confirm({
                title: `Shut out everything older than ${typed.trim()}?`,
                message: "Everyone who hasn’t updated can’t use the app until they do.",
                confirmLabel: "Shut them out",
                cancelLabel: "Go back",
                destructive: true,
              }));
            return isSure && save("minimum_app_version", versionToSave(typed), typed.trim() ? `${typed.trim()} is the oldest that works` : "Every version works");
          }}
        />
      </View>
      <Banner tone="amber" icon="alert-outline" text={`Raising the oldest version shuts out everyone who hasn’t updated. You are on ${APP_VERSION}.`} />
      <Text kind="help" tone="faint">
        Each change is saved at once, and counts for everyone.
      </Text>
    </>
  );
}

const Line = () => <View className="h-px bg-line" />;

interface TypedSettingProps {
  label: string;
  help: string;
  saved: string;
  unit?: ReactNode;
  isNumber?: boolean;
  errorOf: (typed: string) => string | null;
  onSave: (typed: string) => Promise<boolean>;
}

/** One that is typed, with a button that only shows once it is different. */
function TypedSetting({ label, help, saved, unit, isNumber = false, errorOf, onSave }: TypedSettingProps) {
  const [typed, setTyped] = useState(saved);
  const isChanged = typed.trim() !== saved;
  const error = isChanged ? errorOf(typed) : null;
  return (
    <View className="gap-2.5 py-3 web:md:flex-row web:md:items-start web:md:gap-4">
      <View className="web:md:min-w-0 web:md:flex-1">
        <Text kind="bare" className="text-[16px] font-medium leading-5 web:md:text-body-pc">
          {label}
        </Text>
        <Text kind="help" tone="faint">
          {help}
        </Text>
      </View>
      <View className="flex-row items-start gap-2.5">
        <View className="min-w-0 flex-1 web:md:w-[150px] web:md:flex-none">
          <TextField
            label={label}
            isLabelHidden
            value={typed}
            onChange={setTyped}
            error={error ?? undefined}
            keyboardType={isNumber ? "number-pad" : "decimal-pad"}
            inputMode={isNumber ? "numeric" : "decimal"}
            maxLength={isNumber ? 3 : 12}
          />
        </View>
        {unit ? (
          <Text className="pt-3.5 web:md:pt-2.5" tone="quiet">
            {unit}
          </Text>
        ) : null}
        {isChanged && !error ? <Button label="Save" busyLabel="Saving" onPress={() => onSave(typed)} /> : null}
      </View>
    </View>
  );
}
