import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Alert } from "@/shared/utils/alert";
import HeaderIconButton from "@/shared/components/header-icon-button";
import ModernSwitch from "@/shared/components/switch";
import { router, useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import ScreenHeader from "@/shared/components/screen-header";
import { ProfileRow, ProfileSection, PROFILE_VALUE_TEXT_CLASS as VALUE_TEXT_CLASS } from "@/shared/components/profile-row";
import { confirm } from "@/shared/hooks/use-confirm";
import LocationPicker from "@/shared/components/location-picker";
import DetailSkeleton from "@/shared/components/detail-skeleton";
import AvatarUpload from "@/shared/components/avatar-upload";
import LoadingImage from "@/shared/components/loading-image";
import { useOrganizationFieldAccess } from "@/features/profile/hooks/use-organization-field-access";
import { toast } from "@/shared/hooks/use-toast";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import ReferencePicker from "@/shared/components/forms/reference-picker";
import { useReferenceDataStore } from "@/features/reference-data/hooks/use-reference-data";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { OrganizationType } from "@/features/profile/types/profile.types";
import KycSection from "@/features/profile/components/kyc-section";
import KycStatusBadge from "@/features/profile/components/kyc-status-badge";
import ProfileUpdateRequestModal from "@/features/profile-updates/components/profile-update-request-modal";
import OwnershipTransferRequestModal from "@/features/ownership-transfer/components/ownership-transfer-request-modal";
import RatingSummary from "@/shared/components/rating-summary";
import RatingSubmitSheet from "@/features/ratings/components/rating-submit-sheet";
import { useRatingsStore } from "@/features/ratings/hooks/use-ratings-data";
import PhoneVerificationSheet from "@/features/profile/components/phone-verification-sheet";

const ORG_TYPES: OrganizationType[] = [
  "Pharmacy Chain",
  "Healthcare Group",
  "Distributor Network",
  "Other",
];

export default function OrganizationProfileScreen() {
  const { colors } = useTheme();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const params = useLocalSearchParams<{ id?: string }>();

  const organizations = useProfileStore((state) => state.organizations);
  const facilities = useProfileStore((state) => state.facilities);
  const facilityOrgRequests = useProfileStore((state) => state.facilityOrganizationRequests);
  const updateOrganizationProfile = useProfileStore((state) => state.updateOrganizationProfile);
  const updateOrganizationVisibility = useProfileStore((state) => state.updateOrganizationVisibility);
  const addKycDocument = useProfileStore((state) => state.addKycDocument);
  const removeKycDocument = useProfileStore((state) => state.removeKycDocument);
  const submitKyc = useProfileStore((state) => state.submitKyc);
  const removeFacilityFromOrganization = useProfileStore((state) => state.removeFacilityFromOrganization);
  const fetchKycDocuments = useProfileStore((state) => state.fetchKycDocuments);
  const fetchOrganizations = useProfileStore((state) => state.fetchOrganizations);
  const fetchFacilityOrganizationRequests = useProfileStore((state) => state.fetchFacilityOrganizationRequests);
  const organizationMemberships = useProfileStore((state) => state.organizationMemberships);
  const membershipRequests = useProfileStore((state) => state.organizationMembershipRequests);
  const fetchOrganizationMembers = useProfileStore((state) => state.fetchOrganizationMembers);
  const fetchOrganizationMembershipRequests = useProfileStore(
    (state) => state.fetchOrganizationMembershipRequests,
  );
  const requestOrganizationMembership = useProfileStore((state) => state.requestOrganizationMembership);
  const removeOrganizationMember = useProfileStore((state) => state.removeOrganizationMember);

  const [isLoadingOrganization, setIsLoadingOrganization] = useState(true);
  useEffect(() => {
    fetchOrganizations().finally(() => setIsLoadingOrganization(false));
  }, []);

  useEffect(() => {
    if (params.id) {
      fetchKycDocuments("organization", params.id);
      fetchRatingsForEntity("organization", params.id);
      fetchOrganizationMembers(params.id);
      fetchOrganizationMembershipRequests(params.id);
    }
    fetchFacilityOrganizationRequests();
  }, [params.id]);


  const organization = useMemo(() => {
    if (params.id) return organizations.find((o) => o.id === params.id);
    // No id in the URL at all (e.g. arriving from a KYC-decision
    // notification, which doesn't carry a specific org id) — showing
    // the org the person administers is the intended fallback here.
    // This must not fire when an id WAS requested but just hasn't
    // loaded yet, or a cold refresh would silently substitute a
    // different organization instead of showing a loading state.
    return organizations.find((o) => o.adminUserId === currentUserId);
  }, [organizations, params.id, currentUserId]);

  const [editing, setEditing] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [name, setName] = useState(organization?.name ?? "");
  const [type, setType] = useState<OrganizationType>(organization?.type ?? "Pharmacy Chain");
  const [registrationNumber, setRegistrationNumber] = useState(organization?.registrationNumber ?? "");
  const [headquartersLocation, setHeadquartersLocation] = useState(organization?.headquartersLocation ?? "");
  const [region, setRegion] = useState(organization?.region ?? "");
  const [address, setAddress] = useState(organization?.address ?? "");
  const [latitude, setLatitude] = useState<number | undefined>(organization?.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(organization?.longitude);
  const [logoUrl, setLogoUrl] = useState(organization?.logoUrl);
  const [email, setEmail] = useState(organization?.email ?? "");
  const [phone, setPhone] = useState(organization?.phone ?? "");
  const referenceRegions = useReferenceDataStore((state) => state.regions);
  const regionOptions = useMemo(
    () => referenceRegions.map((r) => ({ id: r.name, label: r.name })),
    [referenceRegions],
  );

  // useState's initial value is only read on the first render — without
  // this, these fields would stay frozen on their empty/stale defaults
  // forever, even after `organizations` finishes loading and
  // `organization` resolves correctly. Skipped while editing so an
  // in-progress edit can't be silently clobbered by an unrelated store
  // update.
  useEffect(() => {
    if (!organization || editing) return;
    setName(organization.name);
    setType(organization.type);
    setRegistrationNumber(organization.registrationNumber ?? "");
    setHeadquartersLocation(organization.headquartersLocation ?? "");
    setRegion(organization.region ?? "");
    setAddress(organization.address ?? "");
    setLatitude(organization.latitude);
    setLongitude(organization.longitude);
    setEmail(organization.email ?? "");
    setPhone(organization.phone ?? "");
    setLogoUrl(organization.logoUrl);
  }, [organization, editing]);

  const { role: viewerRole, canSee } = useOrganizationFieldAccess(organization);

  // Every hook sits above this exit: the effects above already use some of these
  // while the page is still loading.
  const requestModalRef = useRef<BottomSheetModal>(null);
  const ownershipTransferModalRef = useRef<BottomSheetModal>(null);
  const ratingSheetRef = useRef<BottomSheetModal>(null);
  const fetchRatingsForEntity = useRatingsStore((state) => state.fetchRatingsForEntity);
  const getMyRatingFor = useRatingsStore((state) => state.getMyRatingFor);
  const phoneVerificationRef = useRef<BottomSheetModal>(null);
  const currentUser = useProfileStore((state) => state.user);
  const canRequestUpdate = usePermissionsStore((state) => state.hasPermission("profile.request_update"));
  const canRequestTransfer = usePermissionsStore((state) => state.hasPermission("ownership_transfer.request"));

  const members = useMemo(
    () => (params.id ? organizationMemberships.filter((m) => m.organizationId === params.id) : []),
    [organizationMemberships, params.id],
  );
  const pendingRequests = useMemo(
    () =>
      params.id
        ? membershipRequests.filter((r) => r.organizationId === params.id && r.status === "pending")
        : [],
    [membershipRequests, params.id],
  );

  if (!organization) {
    if (isLoadingOrganization) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <DetailSkeleton rows={4} />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <Text style={{ color: colors.text, padding: 16 }}>No organization found.</Text>
      </SafeAreaView>
    );
  }

  const isVerified = organization.kyc.status === "verified";
  const isOrgAdmin = viewerRole === "owner";
  const isUserVerified = currentUser.kyc.status === "verified";
  const canManageRequests = viewerRole === "owner" || viewerRole === "admin";
  const isMember = viewerRole === "owner" || viewerRole === "member" || viewerRole === "admin";
  const canManageMembers = viewerRole === "owner" || viewerRole === "admin";
  const myPendingRequest = membershipRequests.find(
    (r) =>
      r.organizationId === organization.id &&
      r.requestedBy === currentUserId &&
      r.status === "pending",
  );
  const orgFacilities = facilities.filter((f) => organization.facilityIds.includes(f.id));
  const pendingLinkRequests = facilityOrgRequests.filter(
    (r) => r.organizationId === organization.id && r.status === "pending",
  );

  const handleSave = () => {
    updateOrganizationProfile(organization.id, {
      name: name.trim(),
      type,
      registrationNumber: registrationNumber.trim() || undefined,
      headquartersLocation: headquartersLocation.trim() || undefined,
      region: region.trim() || undefined,
      address: address.trim() || undefined,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      latitude,
      longitude,
      logoUrl,
    });
    setEditing(false);
  };

  const handleRemoveFacility = async (facilityId: string, facilityName: string) => {
    const ok = await confirm({
      title: "Remove this facility?",
      message: `${facilityName} will no longer belong to ${organization.name}.`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    await removeFacilityFromOrganization(organization.id, facilityId);
    toast.success("Facility removed.");
  };

  const handleRequestJoin = async () => {
    const confirmed = await confirm({
      title: "Request to join this organization?",
      message: `An admin at ${organization.name} will need to approve your request before you become a member.`,
      confirmLabel: "Request to Join",
    });
    if (!confirmed) return;

    setRequesting(true);
    const result = await requestOrganizationMembership(organization.id);
    setRequesting(false);
    if (!result.ok) {
      Alert.alert("Couldn't request to join", result.error ?? "Something went wrong.");
    }
  };

  const handleRemoveMember = async (membershipId: string, memberLabel: string) => {
    const ok = await confirm({
      title: "Remove member?",
      message: `${memberLabel} will lose access to this organization's shared resources.`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    await removeOrganizationMember(membershipId);
    toast.success("Member removed.");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScreenHeader
          title="Organization Profile"
          centered
          actions={
            isOrgAdmin && (
              <HeaderIconButton
                icon={editing ? "check" : "pencil-outline"}
                label={editing ? "Save changes" : "Edit profile"}
                color={editing ? colors.primary : colors.text}
                onPress={() => (editing ? handleSave() : setEditing(true))}
              />
            )
          }
        />

        <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          <View className="items-center mb-2">
            {editing ? (
              <AvatarUpload
                imageUri={logoUrl}
                onImageSelected={setLogoUrl}
                fallbackColor={colors.secondary + "18"}
                fallbackContent={<MaterialCommunityIcons name="domain" size={30} color={colors.secondary} />}
                size={72}
                uploadContext="logos"
              />
            ) : logoUrl ? (
              <LoadingImage source={{ uri: logoUrl }} style={{ width: 72, height: 72, borderRadius: 20 }} borderRadius={36} />
            ) : (
              <View className="w-[72px] h-[72px] rounded-[20px] items-center justify-center" style={{ backgroundColor: colors.secondary + "18" }}>
                <MaterialCommunityIcons name="domain" size={30} color={colors.secondary} />
              </View>
            )}
          </View>

          <View className="items-center mb-3">
            <RatingSummary
              avgRating={organization.avgRating}
              ratingCount={organization.ratingCount}
              emptyLabel="No ratings yet"
            />
          </View>

          {!isOrgAdmin && (
            <Pressable
              onPress={() => ratingSheetRef.current?.present()}
              className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl mb-1"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons name="star-outline" size={16} color={colors.primary} />
              <Text className="text-sm font-semibold" style={{ color: colors.primary }}>
                {getMyRatingFor("organization", organization.id) ? "Edit Your Rating" : "Rate This Organization"}
              </Text>
            </Pressable>
          )}

          {isVerified && canRequestUpdate && (
            <Pressable
              onPress={() => requestModalRef.current?.present()}
              className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl mb-1"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons name="file-edit-outline" size={16} color={colors.primary} />
              <Text className="text-sm font-semibold" style={{ color: colors.primary }}>
                Request Profile Update
              </Text>
            </Pressable>
          )}

          {isUserVerified && canRequestTransfer && !isOrgAdmin && (
            <Pressable
              onPress={() => ownershipTransferModalRef.current?.present()}
              className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl mb-1"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons name="account-key-outline" size={16} color={colors.primary} />
              <Text className="text-sm font-semibold" style={{ color: colors.primary }}>
                Request Ownership
              </Text>
            </Pressable>
          )}

          <ProfileSection title="Organization Details">
            <ProfileRow label="Organization Name">
              {editing && !isVerified ? (
                <TextInput
                  value={name}
                  onChangeText={setName}
                  className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                  style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                />
              ) : (
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{name || "-"}</Text>
              )}
            </ProfileRow>

            <ProfileRow label="Type">
              {editing && !isVerified ? (
                <View className="flex-row flex-wrap gap-2 mt-1.5">
                  {ORG_TYPES.map((option) => {
                    const active = type === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setType(option)}
                        className="px-3 py-2 rounded-full"
                        style={{ backgroundColor: active ? colors.primary : colors.backgroundElement }}
                      >
                        <Text className="text-xs font-semibold" style={{ color: active ? "#fff" : colors.textSecondary }}>
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{organization.type}</Text>
              )}
            </ProfileRow>

            {canSee("registrationNumber") && (
              <ProfileRow label="Registration Number">
                {editing && !isVerified ? (
                  <TextInput
                    value={registrationNumber}
                    onChangeText={setRegistrationNumber}
                    className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                    style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                  />
                ) : (
                  <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{registrationNumber || "-"}</Text>
                )}
              </ProfileRow>
            )}
            <ProfileRow label="Ghana Post GPS (Headquarters)">
              {editing && !isVerified ? (
                <LocationPicker
                  value={headquartersLocation}
                  onChangeText={setHeadquartersLocation}
                  latitude={latitude}
                  longitude={longitude}
                  onLocationCaptured={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                  onLocationCleared={() => {
                    setLatitude(undefined);
                    setLongitude(undefined);
                  }}
                />
              ) : (
                <>
                  <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>
                    {headquartersLocation || "-"}
                  </Text>
                  {latitude !== undefined && longitude !== undefined && (
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                      Current location: {latitude.toFixed(4)}, {longitude.toFixed(4)}
                    </Text>
                  )}
                  {isVerified && (
                    <Pressable
                      onPress={async () => {
                        const { status } = await Location.requestForegroundPermissionsAsync();
                        if (status !== "granted") {
                          toast.error("Location permission denied.");
                          return;
                        }
                        const position = await Location.getCurrentPositionAsync({
                          accuracy: Location.Accuracy.Balanced,
                        });
                        setLatitude(position.coords.latitude);
                        setLongitude(position.coords.longitude);
                        toast.success("Current location updated.");
                      }}
                      className="flex-row items-center gap-1 mt-1.5"
                    >
                      <MaterialCommunityIcons name="crosshairs-gps" size={13} color={colors.primary} />
                      <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                        Update Current Location
                      </Text>
                    </Pressable>
                  )}
                </>
              )}
            </ProfileRow>
            <ProfileRow label="Address">
              {editing && !isVerified ? (
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                  style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                />
              ) : (
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{address || "-"}</Text>
              )}
            </ProfileRow>
            <ProfileRow label="Region">
              {editing && !isVerified ? (
                <ReferencePicker
                  title="Select Region"
                  options={regionOptions}
                  value={region}
                  onChange={setRegion}
                  placeholder="Select a region"
                  emptyMessage="No regions set up yet."
                  searchable={false}
                />
              ) : (
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{region || "-"}</Text>
              )}
            </ProfileRow>
            {canSee("email") && (
              <ProfileRow label="Email">
                {editing && !isVerified ? (
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                    style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                  />
                ) : (
                  <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{email || "-"}</Text>
                )}
              </ProfileRow>
            )}
            {canSee("phone") && (
              <ProfileRow label="Phone">
                {editing && !isVerified ? (
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                    style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                  />
                ) : (
                  <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{phone || "-"}</Text>
                )}
                {Boolean(phone) && organization.phoneAdminApproved && (
                  organization.phoneVerifiedAt ? (
                    <View className="flex-row items-center gap-1 mt-1.5">
                      <MaterialCommunityIcons name="check-decagram" size={13} color={colors.success} />
                      <Text className="text-xs font-semibold" style={{ color: colors.success }}>
                        Verified
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => phoneVerificationRef.current?.present()}
                      className="flex-row items-center gap-1 mt-1.5"
                    >
                      <MaterialCommunityIcons name="phone-alert-outline" size={13} color={colors.primary} />
                      <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                        Not verified — Verify Now
                      </Text>
                    </Pressable>
                  )
                )}
              </ProfileRow>
            )}
          </ProfileSection>

          <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-xs font-semibold" style={{ color: colors.text }}>
              Facilities ({orgFacilities.length})
            </Text>
          </View>

          {!isVerified && (
            <View className="flex-row items-start gap-1.5 rounded-[10px] p-2.5 mb-2.5" style={{ backgroundColor: colors.warning + "12" }}>
              <MaterialCommunityIcons name="information-outline" size={14} color={colors.warning} />
              <Text className="text-xs flex-1 leading-[17px]" style={{ color: colors.warning }}>
                Verify this organization before facilities can request to join it.
              </Text>
            </View>
          )}

          {canManageRequests && pendingLinkRequests.length > 0 && (
            <View style={{ gap: 8, marginBottom: 12 }}>
              <Text className="text-xs font-bold uppercase tracking-[0.3px]" style={{ color: colors.textSecondary }}>
                Pending Requests ({pendingLinkRequests.length})
              </Text>
              {pendingLinkRequests.map((request) => (
                <View key={request.id} className="flex-row items-center gap-2 rounded-[10px] p-2.5" style={{ backgroundColor: colors.backgroundElement }}>
                  <MaterialCommunityIcons name="hospital-building" size={16} color={colors.textSecondary} />
                  <Text className="text-sm flex-1" style={{ color: colors.text }} numberOfLines={1}>
                    {request.facilityName}
                  </Text>
                  <View className="flex-row items-center gap-1 px-2 py-[5px] rounded-lg" style={{ backgroundColor: colors.backgroundSecondary }}>
                    <MaterialCommunityIcons name="clock-outline" size={12} color={colors.textSecondary} />
                    <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: "600" }}>
                      Pending admin review
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={{ gap: 8 }}>
            {orgFacilities.map((f) => (
              <View key={f.id} className="flex-row items-center gap-2 rounded-[10px] p-2.5" style={{ backgroundColor: colors.backgroundElement }}>
                <MaterialCommunityIcons name="hospital-building" size={16} color={colors.textSecondary} />
                <Pressable
                  onPress={() => router.push({ pathname: "/profile/facility-profile", params: { id: f.id } })}
                  style={{ flex: 1 }}
                >
                  <Text className="text-sm" style={{ color: colors.text }} numberOfLines={1}>
                    {f.name}
                  </Text>
                </Pressable>
                <KycStatusBadge status={f.kyc.status} compact />
                {canManageRequests && (
                  <Pressable onPress={() => handleRemoveFacility(f.id, f.name)} hitSlop={8}>
                    <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
                  </Pressable>
                )}
              </View>
            ))}
            {orgFacilities.length === 0 && (
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>No facilities yet.</Text>
            )}
          </View>

          <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

          {/* Members */}
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-xs font-semibold" style={{ color: colors.text }}>
              Members ({members.length})
            </Text>
          </View>

          {!isVerified && (
            <View
              className="flex-row items-start gap-1.5 rounded-[10px] p-2.5 mb-2.5"
              style={{ backgroundColor: colors.warning + "12" }}
            >
              <MaterialCommunityIcons name="information-outline" size={14} color={colors.warning} />
              <Text className="text-xs flex-1 leading-[17px]" style={{ color: colors.warning }}>
                Verify this organization to let verified users request to join.
              </Text>
            </View>
          )}

          {isVerified && !isUserVerified && !isMember && !myPendingRequest && (
            <View
              className="flex-row items-start gap-1.5 rounded-[10px] p-2.5 mb-2.5"
              style={{ backgroundColor: colors.warning + "12" }}
            >
              <MaterialCommunityIcons name="information-outline" size={14} color={colors.warning} />
              <Text className="text-xs flex-1 leading-[17px]" style={{ color: colors.warning }}>
                Verify your own account before requesting to join an organization.
              </Text>
            </View>
          )}

          {isVerified && isUserVerified && !isMember && !myPendingRequest && (
            <Pressable
              onPress={handleRequestJoin}
              disabled={requesting}
              className="py-2.5 rounded-lg items-center mb-3"
              style={{ backgroundColor: colors.primary, opacity: requesting ? 0.6 : 1 }}
            >
              <Text className="text-white text-[13px] font-semibold">
                {requesting ? "Requesting..." : "Request to Join"}
              </Text>
            </Pressable>
          )}

          {myPendingRequest && (
            <View
              className="flex-row items-start gap-1.5 rounded-[10px] p-2.5 mb-2.5"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons name="clock-outline" size={14} color={colors.textSecondary} />
              <Text className="text-xs flex-1 leading-[17px]" style={{ color: colors.textSecondary }}>
                Your request to join is pending review.
              </Text>
            </View>
          )}

          {canManageMembers && pendingRequests.length > 0 && (
            <View className="gap-2 mb-3">
              <Text className="text-xs font-bold uppercase tracking-wide" style={{ color: colors.textSecondary }}>
                Pending Requests ({pendingRequests.length})
              </Text>
              {pendingRequests.map((request) => (
                <View
                  key={request.id}
                  className="flex-row items-center gap-2.5 rounded-[10px] p-2.5"
                  style={{ backgroundColor: colors.backgroundElement }}
                >
                  <View
                    className="w-8 h-8 rounded-full items-center justify-center"
                    style={{ backgroundColor: request.requesterAvatarColor }}
                  >
                    <Text className="text-white text-[11px] font-bold">
                      {request.requesterName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[13px] font-semibold" style={{ color: colors.text }} numberOfLines={1}>
                      {request.requesterName}
                    </Text>
                    <Text className="text-[11px]" style={{ color: colors.textSecondary }} numberOfLines={1}>
                      {request.requesterEmail}
                    </Text>
                  </View>
                  <View
                    className="flex-row items-center gap-1 px-2 py-1 rounded-lg"
                    style={{ backgroundColor: colors.backgroundSecondary }}
                  >
                    <MaterialCommunityIcons name="clock-outline" size={12} color={colors.textSecondary} />
                    <Text className="text-[11px] font-semibold" style={{ color: colors.textSecondary }}>
                      Pending admin review
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {isMember && (
            <View className="gap-2">
              {members.map((member) => (
                <View
                  key={member.id}
                  className="flex-row items-center gap-2.5 rounded-[10px] p-2.5"
                  style={{ backgroundColor: colors.backgroundElement }}
                >
                  <View
                    className="w-8 h-8 rounded-full items-center justify-center"
                    style={{ backgroundColor: member.avatarColor }}
                  >
                    <Text className="text-white text-[11px] font-bold">
                      {member.userName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[13px] font-semibold" style={{ color: colors.text }} numberOfLines={1}>
                      {member.userName}
                    </Text>
                    <Text className="text-[11px] mt-0.5" style={{ color: colors.textSecondary }}>
                      {member.role}
                    </Text>
                  </View>
                  {member.role !== "Admin" && canManageMembers && (
                    <Pressable onPress={() => handleRemoveMember(member.id, member.userName)} hitSlop={8}>
                      <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          )}

          <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

          <Text className="text-xs font-semibold mb-1" style={{ color: colors.text }}>Public Profile</Text>
          <Text className="text-xs leading-[17px]" style={{ color: colors.textSecondary, marginBottom: 10 }}>
            Shown to anyone who taps this organization's avatar. Contact details are visible by
            default for organizations — turn them off if you'd rather keep them private.
          </Text>
          <View className="flex-row items-center justify-between py-2">
            <Text className="text-[13px] font-medium" style={{ color: colors.text }}>Show email publicly</Text>
            <ModernSwitch
              value={organization.publicVisibility.showEmail}
              onValueChange={(value) => updateOrganizationVisibility(organization.id, { showEmail: value })}
              activeColor={colors.primary}
              size="small"
            />
          </View>
          <View className="flex-row items-center justify-between py-2">
            <Text className="text-[13px] font-medium" style={{ color: colors.text }}>Show phone publicly</Text>
            <ModernSwitch
              value={organization.publicVisibility.showPhone}
              onValueChange={(value) => updateOrganizationVisibility(organization.id, { showPhone: value })}
              activeColor={colors.primary}
              size="small"
            />
          </View>

          <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

          <KycSection
            entityType="organization"
            entityId={organization.id}
            kyc={organization.kyc}
            documentTypes={["Business Registration", "Other"]}
            onAddDocument={(docType, fileName, imageUri) =>
              addKycDocument("organization", organization.id, docType, fileName, imageUri)
            }
            onRemoveDocument={(id) => removeKycDocument("organization", organization.id, id)}
            onSubmit={() => submitKyc("organization", organization.id)}
          />

          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      <ProfileUpdateRequestModal
        ref={requestModalRef}
        entityType="organization"
        entityId={organization.id}
        currentValues={{
          name: organization.name,
          type: organization.type,
          location: organization.headquartersLocation ?? null,
          region: organization.region ?? null,
          address: organization.address ?? null,
          phone: organization.phone ?? null,
          email: organization.email ?? null,
        }}
        onSubmitted={() => requestModalRef.current?.dismiss()}
      />

      <OwnershipTransferRequestModal
        ref={ownershipTransferModalRef}
        entityType="organization"
        entityId={organization.id}
        entityName={organization.name}
        onSubmitted={() => ownershipTransferModalRef.current?.dismiss()}
      />

      <RatingSubmitSheet
        ref={ratingSheetRef}
        entityType="organization"
        entityId={organization.id}
        entityLabel={organization.name}
        existingRating={getMyRatingFor("organization", organization.id)}
        onSubmitted={() => ratingSheetRef.current?.dismiss()}
      />

      <PhoneVerificationSheet
        ref={phoneVerificationRef}
        entityType="organization"
        entityId={organization.id}
        phone={phone}
        onVerified={() => phoneVerificationRef.current?.dismiss()}
      />
    </SafeAreaView>
  );
}
