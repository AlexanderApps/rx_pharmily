import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { AccountRole } from "@/features/auth/types/auth.types";
import { useMe } from "@/features/auth/me";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { RadioCards } from "@/shared/ui/radio-cards";
import { Section } from "@/shared/ui/section";
import { Segments } from "@/shared/ui/segments";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { firstNameOf } from "@/shared/utils/format";
import { formatShortDate } from "@/shared/utils/format-date";
import { useGranted } from "../roles/api";
import { ACTIONS, GIVEN_ROLES, isGiven, RUNS, type Setting } from "../roles/rights";
import { useAct } from "../use-act";
import { saveRights, useOverrides, type AccountCase, type Override } from "./api";

interface Work {
  id: string;
  /** Null until something is changed. */
  roles: string[] | null;
  runs: AccountRole | null;
  settings: Record<string, Setting>;
  reason: string;
}

const NOTHING: Omit<Work, "id"> = { roles: null, runs: null, settings: {}, reason: "" };

const settingOf = (override: Override | undefined): Setting => (!override ? "role" : override.isGranted ? "on" : "off");

const isSameSet = (a: string[], b: string[]) => a.length === b.length && a.every((one) => b.includes(one));

/** What one person may do: their roles, and what is different for them alone. Nothing counts until it is saved. */
export function useRights(account: AccountCase | undefined): { body: ReactNode; aside: ReactNode; decision?: { note?: ReactNode; buttons: ReactNode } } {
  const isPhone = useLayout() === "phone";
  const { isSuperadmin } = useMe();
  const act = useAct();
  const isPerson = account?.type === "user";
  const { data: overrides } = useOverrides(isPerson ? account.id : undefined);
  const { data: granted } = useGranted(isPerson);
  const [work, setWork] = useState<Work>({ id: "", ...NOTHING });
  if (!account || !isPerson) return { body: null, aside: null };

  const { roles: newRoles, runs: newRuns, settings, reason } = work.id === account.id ? work : NOTHING;
  // From what is there at that moment, so two quick taps both count.
  const change = (part: (now: Omit<Work, "id">) => Partial<Work>) =>
    setWork((last) => {
      const now = last.id === account.id ? last : { id: account.id, ...NOTHING };
      return { ...now, ...part(now) };
    });
  const firstName = firstNameOf(account.name);
  const hadRoles = account.roles.filter((role) => GIVEN_ROLES.some(({ key }) => key === role));
  const roles = newRoles ?? hadRoles;
  const runs = newRuns ?? account.accountRole;
  const overrideOf = (key: string) => overrides?.find((one) => one.key === key);
  const changed = Object.entries(settings).filter(([key, setting]) => setting !== settingOf(overrideOf(key)));
  const isChanged = changed.length > 0 || runs !== account.accountRole || !isSameSet(roles, hadRoles);
  // An admin's rights are for superadmins to change.
  const canChange = isSuperadmin || account.accountRole === "user";
  const all = ["public", ...roles, ...(runs === "user" ? [] : [runs])];

  const save = async () => {
    const changes = Object.fromEntries(changed.map(([key, setting]) => [key, setting === "role" ? null : setting === "on"]));
    if (await act(() => saveRights(account.id, roles, runs, changes, reason.trim()), `Saved for ${firstName}`)) setWork({ id: account.id, ...NOTHING });
  };

  const body =
    overrides && granted ? (
      <Section title="Marketplace and tools">
        <Text kind="help" tone="faint" className="-mt-2">
          Most people keep what their role gives. Change it here for {firstName} alone.
        </Text>
        <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
          {ACTIONS.map(({ key, label }, index) => {
            const override = overrideOf(key);
            const setting = settings[key] ?? settingOf(override);
            const byRole = isGiven(granted, all, key) ? "on" : "off";
            const note =
              override && setting === settingOf(override)
                ? [[override.by && firstNameOf(override.by), formatShortDate(override.at)].filter(Boolean).join(", "), override.reason].filter(Boolean).join(": ")
                : null;
            return (
              <View
                key={key}
                className={`gap-2 py-2.5 web:md:min-h-[46px] web:md:flex-row web:md:items-center web:md:gap-3 web:md:border-b web:md:border-t-0 web:md:border-line web:md:py-1.5 ${index ? "border-t border-line" : ""}`}
              >
                <View className="min-w-0 web:md:flex-1">
                  <Text className="font-medium">{label}</Text>
                  {note ? (
                    <Text kind="help" tone="faint">
                      {note}
                    </Text>
                  ) : null}
                </View>
                {canChange ? (
                  <View className="self-start web:md:self-center">
                    <Segments<Setting>
                      label={label}
                      value={setting}
                      onChange={(next) => change((now) => ({ settings: { ...now.settings, [key]: next } }))}
                      options={[
                        { value: "on", label: "On" },
                        { value: "off", label: "Off", isRed: true },
                        { value: "role", label: `As the role (${byRole})` },
                      ]}
                    />
                  </View>
                ) : (
                  <Text tone="quiet">{setting === "role" ? byRole : setting}</Text>
                )}
              </View>
            );
          })}
        </View>
      </Section>
    ) : (
      <RowsSkeleton />
    );

  const aside = (
    <>
      <Section title="Roles">
        <View>
          {GIVEN_ROLES.map(({ key, label, note }) => (
            <View key={key} className="pb-1.5">
              <Checkbox
                label={label}
                isChecked={roles.includes(key)}
                isDisabled={!canChange}
                onChange={(isChecked) => change(({ roles: now }) => ({ roles: isChecked ? [...(now ?? hadRoles), key] : (now ?? hadRoles).filter((role) => role !== key) }))}
              />
              <Text kind="help" tone="faint" className="-mt-1.5 pl-[30px] web:md:pl-[27px]">
                {note}
              </Text>
            </View>
          ))}
        </View>
      </Section>
      <Section title="Runs RxPharmily">
        {isSuperadmin ? (
          <RadioCards label="Runs RxPharmily" options={RUNS} value={runs} onChange={(next) => change(() => ({ runs: next }))} />
        ) : (
          <Text tone="quiet">
            {RUNS.find(({ value }) => value === runs)?.label}. Only a superadmin can change this.
          </Text>
        )}
      </Section>
    </>
  );

  return {
    body,
    aside,
    decision: isChanged
      ? {
          note: changed.length ? (
            <TextField label="Why" placeholder="For the other admins" isOptional value={reason} onChange={(value) => change(() => ({ reason: value }))} maxLength={200} />
          ) : undefined,
          buttons: (
            <View className="flex-row gap-2.5">
              <Button kind="outline" label="Undo" isWide={isPhone} onPress={() => setWork({ id: account.id, ...NOTHING })} />
              <Button label="Save changes" busyLabel="Saving" isWide onPress={save} />
            </View>
          ),
        }
      : undefined,
  };
}
