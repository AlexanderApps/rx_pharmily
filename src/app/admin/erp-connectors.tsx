// Admin › ERP Connectors: link each facility's ERP system (ERPNext) to a
// dedicated connector account. The account is created first in the Supabase
// dashboard (Authentication › Add user); linking makes it the facility's
// connector: an ordinary Member, hidden from people (see migration
// 20261126000100_facility_connectors.sql).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/shared/hooks/use-theme";
import EmptyState from "@/shared/components/empty-state";
import ScreenHeader from "@/shared/components/screen-header";
import ListSkeleton from "@/shared/components/list-skeleton";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { isAdminRole } from "@/features/auth/types/auth.types";
import { toast } from "@/shared/hooks/use-toast";
import { confirm } from "@/shared/hooks/use-confirm";

type Row = {
  facilityId: string;
  facilityName: string;
  connectorEmail?: string;
  linkedAt?: Date;
};

export default function ErpConnectorsScreen() {
  const { colors } = useTheme();
  const isAdmin = useAuthStore((state) => isAdminRole(state.profile?.accountRole));
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [linking, setLinking] = useState<Row | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("facility_connectors");
    setLoading(false);
    if (error) {
      toast.error("Couldn't load facilities.");
      return;
    }
    setRows(
      (data ?? []).map((r: any) => ({
        facilityId: r.facility_id,
        facilityName: r.facility_name,
        connectorEmail: r.connector_email ?? undefined,
        linkedAt: r.linked_at ? new Date(r.linked_at) : undefined,
      })),
    );
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => r.facilityName.toLowerCase().includes(q)) : rows;
  }, [rows, search]);

  if (!isAdmin) {
    return <Redirect href="/(tabs)/account" />;
  }

  const link = async () => {
    if (!linking || !email.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc("link_facility_connector", {
      p_email: email.trim(),
      p_facility_id: linking.facilityId,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Connector linked to ${linking.facilityName}.`);
    setLinking(null);
    load();
  };

  const unlink = async (row: Row) => {
    const ok = await confirm({
      title: "Unlink this connector?",
      message: `${row.connectorEmail} will lose access to ${row.facilityName}. The ERP system stops syncing until a connector is linked again.`,
      confirmLabel: "Unlink",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabase.rpc("unlink_facility_connector", { p_facility_id: row.facilityId });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Connector unlinked.");
    load();
  };

  const linkedCount = rows.filter((r) => r.connectorEmail).length;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScreenHeader title="ERP Connectors" subtitle={`${linkedCount} of ${rows.length} facilities linked`} />

      <View className="px-4 pt-3">
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search facilities..."
          placeholderTextColor={colors.textSecondary}
          className="border rounded-lg px-3 py-2.5 text-sm"
          style={{ backgroundColor: colors.backgroundElement, color: colors.text, borderColor: colors.border }}
        />
      </View>

      {loading && rows.length === 0 ? (
        <ListSkeleton variant="card" rows={5} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(r) => r.facilityId}
          contentContainerClassName="p-4 grow"
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          ListEmptyComponent={<EmptyState icon="domain" message="No facilities found." />}
          renderItem={({ item }) => (
            <View
              className="flex-row items-center rounded-xl p-3 gap-3"
              style={{ backgroundColor: colors.backgroundSecondary }}
            >
              <MaterialCommunityIcons
                name={item.connectorEmail ? "link-variant" : "link-variant-off"}
                size={18}
                color={item.connectorEmail ? colors.primary : colors.textSecondary}
              />
              <View className="flex-1">
                <Text className="text-sm font-semibold" style={{ color: colors.text }} numberOfLines={1}>
                  {item.facilityName}
                </Text>
                <Text className="text-[11px] mt-0.5" style={{ color: colors.textSecondary }} numberOfLines={1}>
                  {item.connectorEmail
                    ? `${item.connectorEmail} · since ${item.linkedAt?.toLocaleDateString()}`
                    : "Not linked"}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  if (item.connectorEmail) unlink(item);
                  else {
                    setEmail("");
                    setLinking(item);
                  }
                }}
                className="px-3 py-1.5 rounded-lg"
                style={{ backgroundColor: item.connectorEmail ? colors.backgroundElement : colors.primary }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: item.connectorEmail ? colors.error : "#fff" }}
                >
                  {item.connectorEmail ? "Unlink" : "Link"}
                </Text>
              </Pressable>
            </View>
          )}
        />
      )}

      <Modal visible={!!linking} transparent animationType="fade" onRequestClose={() => setLinking(null)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 bg-black/50 justify-center p-6"
        >
          <View className="rounded-2xl p-[18px]" style={{ backgroundColor: colors.backgroundSecondary }}>
            <Text className="text-base font-bold" style={{ color: colors.text }}>
              Link a connector
            </Text>
            <Text className="text-xs mt-1" style={{ color: colors.textSecondary }}>
              {linking?.facilityName}
            </Text>
            <Text className="text-xs mt-3 leading-5" style={{ color: colors.textSecondary }}>
              Use a dedicated account, not a person's. Create it first in the Supabase dashboard
              (Authentication › Add user), e.g. erp+facility@yourdomain.com. It joins the facility as
              a Member and is hidden from member lists, search and the group chat.
            </Text>
            <Text className="text-xs font-semibold mt-3" style={{ color: colors.text }}>
              Connector account email
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="erp+facility@yourdomain.com"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
              style={{ backgroundColor: colors.backgroundElement, color: colors.text, borderColor: colors.border }}
            />
            <View className="flex-row gap-2.5 mt-[18px]">
              <Pressable
                onPress={() => setLinking(null)}
                className="flex-1 py-2.5 rounded-[10px] items-center"
                style={{ backgroundColor: colors.backgroundElement }}
              >
                <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={link}
                disabled={busy || !email.trim()}
                className="flex-1 py-2.5 rounded-[10px] items-center"
                style={{ backgroundColor: colors.primary, opacity: busy || !email.trim() ? 0.5 : 1 }}
              >
                <Text className="text-sm font-semibold text-white">{busy ? "Linking…" : "Link"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
