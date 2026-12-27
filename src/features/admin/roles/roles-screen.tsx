import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { OtherScreen } from "@/features/account/other-screen";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { TickBox } from "@/shared/ui/checkbox";
import { MenuGroup } from "@/shared/ui/menu-group";
import { SearchField } from "@/shared/ui/search-field";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Cell, HeadCell, TableBox, TableHead } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { ADMIN_HUB } from "../pages";
import { useAct } from "../use-act";
import { saveRoleRights, useFeatures, useGranted, usePermissions, type RoleChange } from "./api";
import { isRoleRight, RIGHT_GROUPS, ROLES, unknownRights, type Right } from "./rights";

/** What each role can see and do. */
export function RolesScreen() {
  const { isSuperadmin } = useMe();
  return isSuperadmin ? <Roles /> : <OtherScreen />;
}

const nameOf = (role: string, right: Right) => `${role} ${right.key}`;

function Roles() {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const client = useQueryClient();
  const act = useAct();
  const permissions = useGranted();
  const features = useFeatures();
  const catalog = usePermissions();
  const [text, setText] = useState("");
  const [role, setRole] = useState("public");
  const [changes, setChanges] = useState<Record<string, RoleChange>>({});
  const count = Object.keys(changes).length;
  useUnsavedChangesGuard({
    hasUnsavedChanges: count > 0,
    title: "Leave without saving?",
    message: "What you changed is lost.",
    confirmLabel: "Leave",
    cancelLabel: "Stay",
  });

  const error = permissions.error ?? features.error ?? catalog.error;
  const isLoaded = permissions.data && features.data && catalog.data;
  const wasOn = (who: string, right: Right) => isRoleRight(permissions.data ?? {}, features.data ?? {}, who, right);
  const isOn = (who: string, right: Right) => changes[nameOf(who, right)]?.isOn ?? wasOn(who, right);
  const flip = (who: string, right: Right) => {
    const key = nameOf(who, right);
    const next = !isOn(who, right);
    const { [key]: _, ...others } = changes;
    setChanges(next === wasOn(who, right) ? others : { ...others, [key]: { role: who, right, isOn: next } });
  };

  const save = async () => {
    const isSure = await confirm({
      title: count === 1 ? "Save this change?" : `Save ${count} changes?`,
      message: "They count at once, for everyone with that role.",
      confirmLabel: "Save",
    });
    if (!isSure || !(await act(() => saveRoleRights(Object.values(changes)), "The roles are changed"))) return;
    setChanges({});
    // An admin has a role as well.
    void client.invalidateQueries({ queryKey: ["me"] });
  };
  const unknown = unknownRights(catalog.data ?? []);
  const wanted = text.trim().toLowerCase();
  const groups = [...RIGHT_GROUPS, ...(unknown.length ? [{ title: "Other", rights: unknown }] : [])]
    .map(({ title, rights }) => ({ title, rights: rights.filter(({ label }) => `${title} ${label}`.toLowerCase().includes(wanted)) }))
    .filter(({ rights }) => rights.length);
  const actions: PageAction[] = count
    ? [
        { label: "Undo", icon: "undo", kind: "outline", onPhone: "bar", onPress: () => setChanges({}) },
        { label: "Save", icon: "check", kind: "main", busyLabel: "Saving", onPress: save },
      ]
    : [];

  return (
    <Page title="Roles" subtitle={count ? `${count} ${count === 1 ? "change" : "changes"}` : undefined} back={ADMIN_HUB} actions={actions}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-8 web:md:p-6">
        {isPhone ? (
          <ViewTabs label="Role" views={ROLES.map(({ key, label, short }) => ({ value: key, label: short ?? label }))} value={role} onChange={setRole} />
        ) : (
          <View className="flex-row flex-wrap items-center gap-3">
            <View className="w-[320px]">
              <SearchField label="Search what they can do" value={text} onChange={setText} />
            </View>
            <Text tone="faint">Superadmins can do everything.</Text>
          </View>
        )}
        {!isLoaded ? (
          error ? (
            <ErrorView
              error={toAppError(error)}
              onRetry={() => {
                void permissions.refetch();
                void features.refetch();
                void catalog.refetch();
              }}
            />
          ) : (
            <RowsSkeleton />
          )
        ) : isPhone ? (
          <>
            <Text tone="faint">{ROLES.find(({ key }) => key === role)?.note}.</Text>
            {groups.map(({ title, rights }) => (
              <MenuGroup key={title} title={title}>
                {rights.map((right) => (
                  <View key={right.key} className="px-3.5">
                    <SwitchRow label={right.label} isOn={isOn(role, right)} onChange={() => flip(role, right)} />
                  </View>
                ))}
              </MenuGroup>
            ))}
          </>
        ) : !groups.length ? (
          <Text tone="faint">Nothing is called that.</Text>
        ) : (
          <TableBox label="What each role can do">
            <TableHead>
              <HeadCell label="What they can do" grow={1} />
              {ROLES.map(({ key, label, short }) => (
                <HeadCell key={key} width={layout === "tablet" ? 84 : 120}>
                  <Text kind="help" numberOfLines={1} className="w-full text-center font-semibold">
                    {layout === "tablet" && key === "pss" ? "Support" : (short ?? label)}
                  </Text>
                </HeadCell>
              ))}
            </TableHead>
            {groups.map(({ title, rights }) => (
              <View key={title} role="rowgroup" aria-label={title}>
                <View className="min-h-8 justify-end border-b border-line px-4 pb-1 pt-2">
                  <Text kind="help" tone="quiet" className="font-semibold">
                    {title}
                  </Text>
                </View>
                {rights.map((right) => (
                  <View key={right.key} role="row" className="min-h-9 flex-row items-center gap-3 border-b border-line px-4">
                    <Cell grow={1}>
                      <Text className="pl-3.5" numberOfLines={2}>
                        {right.label}
                      </Text>
                    </Cell>
                    {ROLES.map(({ key, label }) => (
                      <Cell key={key} width={layout === "tablet" ? 84 : 120}>
                        <View className={`w-full items-center rounded-md py-1.5 ${changes[nameOf(key, right)] ? "bg-amberTint" : ""}`}>
                          <TickBox label={`${label}: ${title}, ${right.label}`} isChecked={isOn(key, right)} onChange={() => flip(key, right)} />
                        </View>
                      </Cell>
                    ))}
                  </View>
                ))}
              </View>
            ))}
          </TableBox>
        )}
      </ScrollView>
    </Page>
  );
}
