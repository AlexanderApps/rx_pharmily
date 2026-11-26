// Admin › ERP Connectors.
// Requests: a facility's ERP (ERPNext) signed in with an email code, accepted
// the Terms, and asked to connect. Approving links that account to a facility
// as its connector: an ordinary Member, hidden from people. A request whose
// facility isn't on RxPharmily yet simply waits.
// Facilities: which facility has a connector; unlink one.
// See migrations 20261126000100 and 20261126000300.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, FlatList, Pressable, TextInput, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { format } from "timeago.js";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/shared/hooks/use-theme";
import EmptyState from "@/shared/components/empty-state";
import ScreenHeader from "@/shared/components/screen-header";
import ListSkeleton from "@/shared/components/list-skeleton";
import StatusFilterTabs from "@/shared/components/status-filter-tabs";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { isAdminRole } from "@/features/auth/types/auth.types";
import { toast } from "@/shared/hooks/use-toast";
import { confirm } from "@/shared/hooks/use-confirm";

type FacilityRow = { facilityId: string; facilityName: string; connectorEmail?: string; linkedAt?: Date };
type RequestRow = {
  id: string;
  email: string;
  erpSite?: string;
  suggestedFacilityId?: string;
  createdAt: Date;
};

export default function ErpConnectorsScreen() {
  const { colors } = useTheme();
  const isAdmin = useAuthStore((state) => isAdminRole(state.profile?.accountRole));
  const [tab, setTab] = useState<"requests" | "facilities">("requests");
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [approving, setApproving] = useState<RequestRow | null>(null);
  const [rejecting, setRejecting] = useState<RequestRow | null>(null);
  const [pickedFacility, setPickedFacility] = useState<string | null>(null);
  const [facilitySearch, setFacilitySearch] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [fac, req] = await Promise.all([
      supabase.rpc("facility_connectors"),
      supabase
        .from("erp_connection_requests")
        .select("id, email, erp_site, suggested_facility_id, created_at")
        .eq("status", "pending")
        .order("created_at"),
    ]);
    setLoading(false);
    if (fac.error || req.error) {
      toast.error("Couldn't load ERP connectors.");
      return;
    }
    setFacilities(
      (fac.data ?? []).map((r: any) => ({
        facilityId: r.facility_id,
        facilityName: r.facility_name,
        connectorEmail: r.connector_email ?? undefined,
        linkedAt: r.linked_at ? new Date(r.linked_at) : undefined,
      })),
    );
    setRequests(
      (req.data ?? []).map((r: any) => ({
        id: r.id,
        email: r.email,
        erpSite: r.erp_site ?? undefined,
        suggestedFacilityId: r.suggested_facility_id ?? undefined,
        createdAt: new Date(r.created_at),
      })),
    );
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const facilityName = useCallback(
    (id?: string) => facilities.find((f) => f.facilityId === id)?.facilityName,
    [facilities],
  );

  const shownFacilities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? facilities.filter((f) => f.facilityName.toLowerCase().includes(q)) : facilities;
  }, [facilities, search]);

  const pickable = useMemo(() => {
    const q = facilitySearch.trim().toLowerCase();
    return facilities.filter((f) => !q || f.facilityName.toLowerCase().includes(q)).slice(0, 30);
  }, [facilities, facilitySearch]);

  if (!isAdmin) {
    return <Redirect href="/(tabs)/account" />;
  }

  const openApprove = (r: RequestRow) => {
    setPickedFacility(r.suggestedFacilityId ?? null);
    setFacilitySearch("");
    setApproving(r);
  };

  const approve = async () => {
    if (!approving || !pickedFacility) return;
    setBusy(true);
    const { error } = await supabase.rpc("approve_erp_connection", {
      p_request_id: approving.id,
      p_facility_id: pickedFacility,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Connected to ${facilityName(pickedFacility)}.`);
    setApproving(null);
    load();
  };

  const reject = async () => {
    if (!rejecting || !reason.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc("reject_erp_connection", { p_request_id: rejecting.id, p_reason: reason.trim() });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Request rejected.");
    setRejecting(null);
    load();
  };

  const unlink = async (row: FacilityRow) => {
    const ok = await confirm({
      title: "Unlink this connector?",
      message: `${row.facilityName}'s ERP loses access and stops syncing. It can request a new connection.`,
      confirmLabel: "Unlink",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabase.rpc("unlink_facility_connector", { p_facility_id: row.facilityId });
    if (error) return toast.error(error.message);
    toast.success("Connector unlinked.");
    load();
  };

  const inputStyle = { backgroundColor: colors.backgroundElement, color: colors.text, borderColor: colors.border };
  const card = { backgroundColor: colors.backgroundSecondary };
  const linkedCount = facilities.filter((f) => f.connectorEmail).length;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScreenHeader title="ERP Connectors" subtitle={`${linkedCount} of ${facilities.length} facilities linked`} />
      <StatusFilterTabs
        options={[
          { key: "requests", label: "Requests", count: requests.length },
          { key: "facilities", label: "Facilities" },
        ]}
        selected={tab}
        onSelect={(k) => setTab(k as "requests" | "facilities")}
      />

      {loading && facilities.length === 0 ? (
        <ListSkeleton variant="card" rows={5} />
      ) : tab === "requests" ? (
        <FlatList
          data={requests}
          keyExtractor={(r) => r.id}
          contentContainerClassName="p-4 grow"
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          ListEmptyComponent={<EmptyState icon="link-variant" message="No connection requests waiting." />}
          renderItem={({ item }) => {
            const suggested = facilityName(item.suggestedFacilityId);
            return (
              <View className="rounded-xl p-3" style={card}>
                <Text className="text-sm font-semibold" style={{ color: colors.text }} numberOfLines={1}>
                  {item.email}
                </Text>
                <Text className="text-[11px] mt-0.5" style={{ color: colors.textSecondary }} numberOfLines={2}>
                  {[item.erpSite, `requested ${format(item.createdAt)}`, "email verified", "terms accepted"]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                <Text className="text-xs mt-1.5" style={{ color: suggested ? colors.text : colors.textSecondary }}>
                  {suggested ? `Matches ${suggested} (same email)` : "No facility with this email yet: waiting, or pick one."}
                </Text>
                <View className="flex-row gap-2 mt-2.5">
                  <Pressable
                    onPress={() => {
                      setReason("");
                      setRejecting(item);
                    }}
                    className="flex-1 py-2 rounded-lg items-center"
                    style={{ backgroundColor: colors.backgroundElement }}
                  >
                    <Text className="text-xs font-semibold" style={{ color: colors.error }}>
                      Reject
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openApprove(item)}
                    className="flex-1 py-2 rounded-lg items-center"
                    style={{ backgroundColor: colors.primary }}
                  >
                    <Text className="text-xs font-semibold text-white">Approve…</Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
        />
      ) : (
        <>
          <View className="px-4">
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search facilities..."
              placeholderTextColor={colors.textSecondary}
              className="border rounded-lg px-3 py-2.5 text-sm"
              style={inputStyle}
            />
          </View>
          <FlatList
            data={shownFacilities}
            keyExtractor={(r) => r.facilityId}
            contentContainerClassName="p-4 grow"
            ItemSeparatorComponent={() => <View className="h-2.5" />}
            ListEmptyComponent={<EmptyState icon="domain" message="No facilities found." />}
            renderItem={({ item }) => (
              <View className="flex-row items-center rounded-xl p-3 gap-3" style={card}>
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
                    {item.connectorEmail ? `${item.connectorEmail} · since ${item.linkedAt?.toLocaleDateString()}` : "Not linked"}
                  </Text>
                </View>
                {item.connectorEmail && (
                  <Pressable onPress={() => unlink(item)} className="px-3 py-1.5 rounded-lg" style={{ backgroundColor: colors.backgroundElement }}>
                    <Text className="text-xs font-semibold" style={{ color: colors.error }}>
                      Unlink
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          />
        </>
      )}

      {/* Approve: choose the facility */}
      <Modal visible={!!approving} transparent animationType="fade" onRequestClose={() => setApproving(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1 bg-black/50 justify-center p-6">
          <View className="rounded-2xl p-[18px] max-h-[85%]" style={card}>
            <Text className="text-base font-bold" style={{ color: colors.text }}>
              Approve ERP connection
            </Text>
            <Text className="text-xs mt-1" style={{ color: colors.textSecondary }}>
              {approving?.email} becomes the connector of the facility you choose.
            </Text>
            <TextInput
              value={facilitySearch}
              onChangeText={setFacilitySearch}
              placeholder="Search facilities..."
              placeholderTextColor={colors.textSecondary}
              className="border rounded-lg px-3 py-2.5 text-sm mt-3"
              style={inputStyle}
            />
            <FlatList
              data={pickable}
              keyExtractor={(f) => f.facilityId}
              style={{ maxHeight: 260, marginTop: 8 }}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const on = item.facilityId === pickedFacility;
                return (
                  <Pressable
                    onPress={() => setPickedFacility(item.facilityId)}
                    className="flex-row items-center gap-2 py-2 px-2 rounded-lg"
                    style={{ backgroundColor: on ? colors.backgroundElement : "transparent" }}
                  >
                    <MaterialCommunityIcons
                      name={on ? "radiobox-marked" : "radiobox-blank"}
                      size={18}
                      color={on ? colors.primary : colors.textSecondary}
                    />
                    <Text className="flex-1 text-sm" style={{ color: colors.text }} numberOfLines={1}>
                      {item.facilityName}
                    </Text>
                    {item.connectorEmail && (
                      <Text className="text-[10px]" style={{ color: colors.error }}>
                        has a connector
                      </Text>
                    )}
                  </Pressable>
                );
              }}
            />
            <View className="flex-row gap-2.5 mt-[14px]">
              <Pressable onPress={() => setApproving(null)} className="flex-1 py-2.5 rounded-[10px] items-center" style={{ backgroundColor: colors.backgroundElement }}>
                <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={approve}
                disabled={busy || !pickedFacility}
                className="flex-1 py-2.5 rounded-[10px] items-center"
                style={{ backgroundColor: colors.primary, opacity: busy || !pickedFacility ? 0.5 : 1 }}
              >
                <Text className="text-sm font-semibold text-white">{busy ? "Approving…" : "Approve"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Reject: reason shown in the facility's ERP */}
      <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1 bg-black/50 justify-center p-6">
          <View className="rounded-2xl p-[18px]" style={card}>
            <Text className="text-base font-bold" style={{ color: colors.text }}>
              Reject request
            </Text>
            <Text className="text-xs mt-1" style={{ color: colors.textSecondary }}>
              {rejecting?.email}: the reason is shown in the facility's ERP.
            </Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="e.g. Register your facility on RxPharmily first"
              placeholderTextColor={colors.textSecondary}
              multiline
              className="border rounded-lg px-3 py-2.5 text-sm mt-3 min-h-[70px]"
              style={{ ...inputStyle, textAlignVertical: "top" }}
            />
            <View className="flex-row gap-2.5 mt-[14px]">
              <Pressable onPress={() => setRejecting(null)} className="flex-1 py-2.5 rounded-[10px] items-center" style={{ backgroundColor: colors.backgroundElement }}>
                <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={reject}
                disabled={busy || !reason.trim()}
                className="flex-1 py-2.5 rounded-[10px] items-center"
                style={{ backgroundColor: colors.error, opacity: busy || !reason.trim() ? 0.5 : 1 }}
              >
                <Text className="text-sm font-semibold text-white">Reject</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
