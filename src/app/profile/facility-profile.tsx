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
import { toast } from "@/shared/hooks/use-toast";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { FacilityDeliveryOption } from "@/features/profile/types/profile.types";
import KycSection from "@/features/profile/components/kyc-section";
import ProfileUpdateRequestModal from "@/features/profile-updates/components/profile-update-request-modal";
import OwnershipTransferRequestModal from "@/features/ownership-transfer/components/ownership-transfer-request-modal";
import PhoneVerificationSheet from "@/features/profile/components/phone-verification-sheet";
import { useFacilityFieldAccess } from "@/features/profile/hooks/use-facility-field-access";
import ReferencePicker from "@/shared/components/forms/reference-picker";
import RatingSummary from "@/shared/components/rating-summary";
import RatingSubmitSheet from "@/features/ratings/components/rating-submit-sheet";
import { useRatingsStore } from "@/features/ratings/hooks/use-ratings-data";
import MultiSelectPicker from "@/shared/components/forms/multi-select-picker";
import { useReferenceDataStore } from "@/features/reference-data/hooks/use-reference-data";

export default function FacilityProfileScreen() {
  const { colors } = useTheme();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const params = useLocalSearchParams<{ id?: string }>();

  const facilities = useProfileStore((state) => state.facilities);
  const facilityMemberships = useProfileStore((state) => state.facilityMemberships);
  const membershipRequests = useProfileStore((state) => state.facilityMembershipRequests);
  const organizations = useProfileStore((state) => state.organizations);
  const facilityOrgRequests = useProfileStore((state) => state.facilityOrganizationRequests);
  const user = useProfileStore((state) => state.user);
  const updateFacilityProfile = useProfileStore((state) => state.updateFacilityProfile);
  const updateFacilityVisibility = useProfileStore((state) => state.updateFacilityVisibility);
  const addKycDocument = useProfileStore((state) => state.addKycDocument);
  const removeKycDocument = useProfileStore((state) => state.removeKycDocument);
  const submitKyc = useProfileStore((state) => state.submitKyc);
  const requestFacilityMembership = useProfileStore((state) => state.requestFacilityMembership);
  const removeFacilityMember = useProfileStore((state) => state.removeFacilityMember);
  const requestFacilityOrganizationLink = useProfileStore(
    (state) => state.requestFacilityOrganizationLink,
  );
  const fetchFacilities = useProfileStore((state) => state.fetchFacilities);
  const fetchOrganizations = useProfileStore((state) => state.fetchOrganizations);
  const fetchFacilityMembers = useProfileStore((state) => state.fetchFacilityMembers);
  const fetchFacilityMembershipRequests = useProfileStore(
    (state) => state.fetchFacilityMembershipRequests,
  );
  const fetchFacilityOrganizationRequests = useProfileStore(
    (state) => state.fetchFacilityOrganizationRequests,
  );
  const fetchKycDocuments = useProfileStore((state) => state.fetchKycDocuments);

  const [isLoadingFacility, setIsLoadingFacility] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchFacilities(),
      fetchOrganizations(),
      fetchFacilityOrganizationRequests(),
    ]).finally(() => setIsLoadingFacility(false));
  }, []);

  useEffect(() => {
    if (params.id) {
      fetchFacilityMembers(params.id);
      fetchFacilityMembershipRequests(params.id);
      fetchKycDocuments("facility", params.id);
      fetchRatingsForEntity("facility", params.id);
    }
  }, [params.id]);

  const members = useMemo(
    () => (params.id ? facilityMemberships.filter((m) => m.facilityId === params.id) : []),
    [facilityMemberships, params.id],
  );
  const pendingRequests = useMemo(
    () =>
      params.id
        ? membershipRequests.filter(
            (r) => r.facilityId === params.id && r.status === "pending",
          )
        : [],
    [membershipRequests, params.id],
  );
  const facility = useMemo(
    () => facilities.find((f) => f.id === params.id),
    [facilities, params.id],
  );

  const [editing, setEditing] = useState(false);
  const [showOrgPicker, setShowOrgPicker] = useState(false);
  const [linkingOrgId, setLinkingOrgId] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [name, setName] = useState(facility?.name ?? "");
  const [type, setType] = useState<string[]>(facility?.type ?? []);
  const referenceFacilityTypes = useReferenceDataStore((state) => state.facilityTypes);
  const facilityTypeOptions = useMemo(
    () => referenceFacilityTypes.map((t) => ({ id: t.name, label: t.name })),
    [referenceFacilityTypes],
  );
  const [location, setLocation] = useState(facility?.location ?? "");
  const [latitude, setLatitude] = useState<number | undefined>(facility?.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(facility?.longitude);
  const [logoUrl, setLogoUrl] = useState(facility?.logoUrl);
  const [region, setRegion] = useState(facility?.region ?? "");
  const referenceRegions = useReferenceDataStore((state) => state.regions);
  const regionOptions = useMemo(
    () => referenceRegions.map((r) => ({ id: r.name, label: r.name })),
    [referenceRegions],
  );
  const [address, setAddress] = useState(facility?.address ?? "");
  const [phone, setPhone] = useState(facility?.phone ?? "");
  const [email, setEmail] = useState(facility?.email ?? "");
  const [registrationNumber, setRegistrationNumber] = useState(
    facility?.registrationNumber ?? "",
  );
  const [deliveryOptions, setDeliveryOptions] = useState<FacilityDeliveryOption[]>(
    facility?.deliveryOptions ?? [],
  );
  const [insuranceAccepted, setInsuranceAccepted] = useState<string[]>(
    facility?.insuranceAccepted ?? [],
  );
  const referenceInsuranceProviders = useReferenceDataStore((state) => state.insuranceProviders);
  const insuranceOptions = useMemo(
    () => referenceInsuranceProviders.map((p) => ({ id: p.name, label: p.name })),
    [referenceInsuranceProviders],
  );
  const deliveryOptionChoices: FacilityDeliveryOption[] = [
    "Pickup",
    "Home Delivery",
    "Courier Delivery",
    "Same-Day Delivery",
  ];

  // useState's initial value is only read on the very first render — on a
  // cold refresh, `facility` starts undefined and these fields would
  // otherwise stay stuck on their empty defaults forever, even after
  // `facilities` finishes loading and `facility` resolves correctly.
  useEffect(() => {
    if (!facility || editing) return;
    setName(facility.name);
    setType(facility.type);
    setLocation(facility.location);
    setLatitude(facility.latitude);
    setLongitude(facility.longitude);
    setRegion(facility.region);
    setAddress(facility.address ?? "");
    setPhone(facility.phone ?? "");
    setEmail(facility.email ?? "");
    setRegistrationNumber(facility.registrationNumber ?? "");
    setLogoUrl(facility.logoUrl);
    setDeliveryOptions(facility.deliveryOptions);
    setInsuranceAccepted(facility.insuranceAccepted);
  }, [facility, editing]);

  const { role: viewerRole, canSee } = useFacilityFieldAccess(facility);

  // Every hook sits above this exit: the effects above already use some of these
  // while the page is still loading.
  const requestModalRef = useRef<BottomSheetModal>(null);
  const ownershipTransferModalRef = useRef<BottomSheetModal>(null);
  const ratingSheetRef = useRef<BottomSheetModal>(null);
  const fetchRatingsForEntity = useRatingsStore((state) => state.fetchRatingsForEntity);
  const getMyRatingFor = useRatingsStore((state) => state.getMyRatingFor);
  const phoneVerificationRef = useRef<BottomSheetModal>(null);
  const canRequestUpdate = usePermissionsStore((state) => state.hasPermission("profile.request_update"));
  const canRequestTransfer = usePermissionsStore((state) => state.hasPermission("ownership_transfer.request"));

  if (!facility) {
    if (isLoadingFacility) {
      return (
        <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
          <DetailSkeleton rows={4} />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <Text className="p-4" style={{ color: colors.text }}>
          No facility found.
        </Text>
      </SafeAreaView>
    );
  }

  const isVerified = facility.kyc.status === "verified";
  const isUserVerified = user.kyc.status === "verified";
  // Named isOwner rather than something like isOwnerOrAdmin because
  // every owner-level check in this file already reads this one
  // variable — per the spec, admin gets "everything" a facility owner
  // does, and this is the single place that grants it, rather than
  // separately adding "|| viewerRole === 'admin'" at each of the ~8
  // places isOwner is checked below.
  const isOwner = viewerRole === "owner" || viewerRole === "admin";
  const isMember = viewerRole === "owner" || viewerRole === "member" || viewerRole === "admin";
  const canManageMembers = viewerRole === "owner" || viewerRole === "admin";
  const myPendingRequest = membershipRequests.find(
    (r) =>
      r.facilityId === facility.id &&
      r.requestedBy === currentUserId &&
      r.status === "pending",
  );
  const orgLinkPendingRequest = facilityOrgRequests.find(
    (r) => r.facilityId === facility.id && r.status === "pending",
  );
  const linkedOrganization = organizations.find((o) => o.id === facility.organizationId);
  const eligibleOrganizations = organizations.filter((o) => o.kyc.status === "verified");

  const handleRequestOrgLink = async (organizationId: string) => {
    setLinkingOrgId(organizationId);
    const result = await requestFacilityOrganizationLink(facility.id, organizationId);
    setLinkingOrgId(null);
    if (!result.ok) {
      Alert.alert("Couldn't request to join", result.error ?? "Something went wrong.");
      return;
    }
    setShowOrgPicker(false);
  };

  const handleSave = () => {
    updateFacilityProfile(facility.id, {
      name: name.trim(),
      type,
      location: location.trim(),
      region: region.trim(),
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      registrationNumber: registrationNumber.trim() || undefined,
      latitude,
      longitude,
      logoUrl,
      deliveryOptions,
      insuranceAccepted,
    });
    setEditing(false);
  };

  const handleRequestJoin = async () => {
    const confirmed = await confirm({
      title: "Request to join this facility?",
      message: `An admin at ${facility.name} will need to approve your request before you become a member.`,
      confirmLabel: "Request to Join",
    });
    if (!confirmed) return;

    setRequesting(true);
    const result = await requestFacilityMembership(facility.id);
    setRequesting(false);
    if (!result.ok) {
      Alert.alert("Couldn't request to join", result.error ?? "Something went wrong.");
    }
  };

  const handleRemoveMember = async (membershipId: string, memberLabel: string) => {
    const ok = await confirm({
      title: "Remove member?",
      message: `${memberLabel} will lose access to this facility's shared resources.`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    await removeFacilityMember(membershipId);
    toast.success("Member removed.");
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {/* Header */}
        <ScreenHeader
          title={facility.name}
          centered
          actions={
            isOwner && (
              <HeaderIconButton
                icon={editing ? "check" : "pencil-outline"}
                label={editing ? "Save changes" : "Edit profile"}
                color={editing ? colors.primary : colors.text}
                onPress={() => (editing ? handleSave() : setEditing(true))}
              />
            )
          }
        />

        <ScrollView
          contentContainerClassName="p-4"
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar */}
          <View className="items-center mb-2">
            {editing ? (
              <AvatarUpload
                imageUri={logoUrl}
                onImageSelected={setLogoUrl}
                fallbackColor={colors.success + "18"}
                fallbackContent={
                  <MaterialCommunityIcons
                    name="hospital-building"
                    size={30}
                    color={colors.success}
                  />
                }
                size={72}
                uploadContext="logos"
              />
            ) : logoUrl ? (
              <LoadingImage
                source={{ uri: logoUrl }}
                style={{ width: 72, height: 72, borderRadius: 20 }}
                borderRadius={36}
              />
            ) : (
              <View
                className="w-[72px] h-[72px] rounded-[20px] items-center justify-center"
                style={{ backgroundColor: colors.success + "18" }}
              >
                <MaterialCommunityIcons
                  name="hospital-building"
                  size={30}
                  color={colors.success}
                />
              </View>
            )}
          </View>

          <View className="items-center mb-3">
            <RatingSummary
              avgRating={facility.avgRating}
              ratingCount={facility.ratingCount}
              emptyLabel="No ratings yet"
            />
          </View>

          {!isMember && (
            <Pressable
              onPress={() => ratingSheetRef.current?.present()}
              className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl mb-1"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons name="star-outline" size={16} color={colors.primary} />
              <Text className="text-sm font-semibold" style={{ color: colors.primary }}>
                {getMyRatingFor("facility", facility.id) ? "Edit Your Rating" : "Rate This Facility"}
              </Text>
            </Pressable>
          )}

          {isMember && isVerified && canRequestUpdate && (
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

          {isUserVerified && canRequestTransfer && !isOwner && (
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

          <ProfileSection title="Facility Details">
            <ProfileRow label="Facility Name">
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
                <MultiSelectPicker
                  title="Select Facility Type"
                  options={facilityTypeOptions}
                  value={type}
                  onChange={setType}
                  placeholder="Select facility types"
                  emptyMessage="No facility types set up yet."
                />
              ) : (
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>
                  {facility.type.length > 0 ? facility.type.join(", ") : "-"}
                </Text>
              )}
            </ProfileRow>

            <ProfileRow label="Ghana Post GPS">
              {editing && !isVerified ? (
                <LocationPicker
                  value={location}
                  onChangeText={setLocation}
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
                    {location || "-"}
                  </Text>
                  {latitude !== undefined && longitude !== undefined && (
                    <Text
                      className="text-[11px] mt-0.5"
                      style={{ color: colors.textSecondary }}
                    >
                      Current location: {latitude.toFixed(4)}, {longitude.toFixed(4)}
                    </Text>
                  )}
                  {/* Current location (GPS coordinates) stays freely
                      updatable even once verified — only the Ghana Post
                      GPS text above is locked. */}
                  {isVerified && isOwner && (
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
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>
                  {region || "-"}
                </Text>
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
            {canSee("phone") && (
              <ProfileRow label="Phone">
                {editing && !isVerified ? (
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                    style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                  />
                ) : (
                  <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{phone || "-"}</Text>
                )}
                {Boolean(phone) && facility.phoneAdminApproved && (
                  facility.phoneVerifiedAt ? (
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
            {canSee("email") && (
              <ProfileRow label="Email">
                {editing && !isVerified ? (
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    className="border rounded-lg px-3 py-2.5 text-sm mt-1.5"
                    style={{ backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text }}
                  />
                ) : (
                  <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>{email || "-"}</Text>
                )}
              </ProfileRow>
            )}
          </ProfileSection>

          <ProfileSection title="Operational Details">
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

            <ProfileRow label="Delivery Options">
              {editing ? (
                <View className="flex-row flex-wrap gap-2 mt-1.5">
                  {deliveryOptionChoices.map((option) => {
                    const active = deliveryOptions.includes(option);
                    return (
                      <Pressable
                        key={option}
                        onPress={() =>
                          setDeliveryOptions((prev) =>
                            active ? prev.filter((o) => o !== option) : [...prev, option],
                          )
                        }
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
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>
                  {facility.deliveryOptions.length > 0 ? facility.deliveryOptions.join(", ") : "-"}
                </Text>
              )}
            </ProfileRow>

            <ProfileRow label="Insurance Accepted">
              {editing ? (
                <MultiSelectPicker
                  title="Select Insurance Accepted"
                  options={insuranceOptions}
                  value={insuranceAccepted}
                  onChange={setInsuranceAccepted}
                  placeholder="Select insurance providers"
                  emptyMessage="No insurance providers set up yet."
                />
              ) : (
                <Text className={VALUE_TEXT_CLASS} style={{ color: colors.text }}>
                  {facility.insuranceAccepted.length > 0 ? facility.insuranceAccepted.join(", ") : "-"}
                </Text>
              )}
            </ProfileRow>
          </ProfileSection>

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
              <MaterialCommunityIcons
                name="information-outline"
                size={14}
                color={colors.warning}
              />
              <Text
                className="text-xs flex-1 leading-[17px]"
                style={{ color: colors.warning }}
              >
                Verify this facility to unlock shared resources (price templates, facility
                chat) and let verified users request to join.
              </Text>
            </View>
          )}

          {isVerified && !isUserVerified && !isMember && !myPendingRequest && (
            <View
              className="flex-row items-start gap-1.5 rounded-[10px] p-2.5 mb-2.5"
              style={{ backgroundColor: colors.warning + "12" }}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={14}
                color={colors.warning}
              />
              <Text
                className="text-xs flex-1 leading-[17px]"
                style={{ color: colors.warning }}
              >
                Verify your own account before requesting to join a facility.
              </Text>
            </View>
          )}

          {isVerified && isUserVerified && !isMember && !myPendingRequest && (
            <Pressable
              onPress={handleRequestJoin}
              disabled={requesting}
              className="py-2.5 rounded-lg items-center mb-3"
              style={{
                backgroundColor: colors.primary,
                opacity: requesting ? 0.6 : 1,
              }}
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
              <MaterialCommunityIcons
                name="clock-outline"
                size={14}
                color={colors.textSecondary}
              />
              <Text
                className="text-xs flex-1 leading-[17px]"
                style={{ color: colors.textSecondary }}
              >
                Your request to join is pending review.
              </Text>
            </View>
          )}

          {canManageMembers && pendingRequests.length > 0 && (
            <View className="gap-2 mb-3">
              <Text
                className="text-xs font-bold uppercase tracking-wide"
                style={{ color: colors.textSecondary }}
              >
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
                      {request.requesterName
                        .split(" ")
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text
                      className="text-[13px] font-semibold"
                      style={{ color: colors.text }}
                      numberOfLines={1}
                    >
                      {request.requesterName}
                    </Text>
                    <Text
                      className="text-[11px]"
                      style={{ color: colors.textSecondary }}
                      numberOfLines={1}
                    >
                      {request.requesterEmail}
                    </Text>
                  </View>
                  <View
                    className="flex-row items-center gap-1 px-2 py-1 rounded-lg"
                    style={{ backgroundColor: colors.backgroundSecondary }}
                  >
                    <MaterialCommunityIcons
                      name="clock-outline"
                      size={12}
                      color={colors.textSecondary}
                    />
                    <Text
                      className="text-[11px] font-semibold"
                      style={{ color: colors.textSecondary }}
                    >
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
                      {member.userName
                        .split(" ")
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text
                      className="text-[13px] font-semibold"
                      style={{ color: colors.text }}
                      numberOfLines={1}
                    >
                      {member.userName}
                    </Text>
                    <Text
                      className="text-[11px] mt-0.5"
                      style={{ color: colors.textSecondary }}
                    >
                      {member.role}
                    </Text>
                  </View>
                  {member.role !== "Owner" && canManageMembers && (
                    <Pressable
                      onPress={() => handleRemoveMember(member.id, member.userName)}
                      hitSlop={8}
                    >
                      <MaterialCommunityIcons
                        name="close"
                        size={16}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          )}

          {isVerified && (
            <View className="flex-row gap-2 mt-3.5">
              {isMember && (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/profile/price-templates",
                      params: { facilityId: facility.id },
                    })
                  }
                  className="flex-1 flex-row items-center justify-center gap-1.5 py-2.5 rounded-[10px]"
                  style={{ backgroundColor: colors.backgroundElement }}
                >
                  <MaterialCommunityIcons
                    name="file-table-outline"
                    size={16}
                    color={colors.text}
                  />
                  <Text className="text-xs font-semibold" style={{ color: colors.text }}>
                    Price Templates
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => router.push("/chat")}
                className="flex-1 flex-row items-center justify-center gap-1.5 py-2.5 rounded-[10px]"
                style={{ backgroundColor: colors.backgroundElement }}
              >
                <MaterialCommunityIcons
                  name="chat-outline"
                  size={16}
                  color={colors.text}
                />
                <Text className="text-xs font-semibold" style={{ color: colors.text }}>
                  Facility Chat
                </Text>
              </Pressable>
            </View>
          )}

          {isMember && (
            <>
              <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

              {/* Public Profile */}
              <Text className="text-xs font-semibold mb-1" style={{ color: colors.text }}>
                Public Profile
              </Text>
              <Text
                className="text-xs leading-[17px] mb-2.5"
                style={{ color: colors.textSecondary }}
              >
                Shown to anyone who taps this facility's avatar. Contact details are visible
                by default for facilities — turn them off if you'd rather keep them private.
              </Text>
              <View className="flex-row items-center justify-between py-2">
                <Text className="text-[13px] font-medium" style={{ color: colors.text }}>
                  Show email publicly
                </Text>
                <ModernSwitch
                  value={facility.publicVisibility.showEmail}
                  disabled={!isOwner}
                  onValueChange={(value) => isOwner && updateFacilityVisibility(facility.id, { showEmail: value })}
                  activeColor={colors.primary}
                  size="small"
                />
              </View>
              <View className="flex-row items-center justify-between py-2">
                <Text className="text-[13px] font-medium" style={{ color: colors.text }}>
                  Show phone publicly
                </Text>
                <ModernSwitch
                  value={facility.publicVisibility.showPhone}
                  disabled={!isOwner}
                  onValueChange={(value) => isOwner && updateFacilityVisibility(facility.id, { showPhone: value })}
                  activeColor={colors.primary}
                  size="small"
                />
              </View>
            </>
          )}

          <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

          {/* Organization */}
          <Text className="text-xs font-semibold mb-2" style={{ color: colors.text }}>
            Organization
          </Text>
          {linkedOrganization ? (
            <View
              className="flex-row items-center gap-2 rounded-[10px] p-2.5"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons
                name="domain"
                size={16}
                color={colors.textSecondary}
              />
              <Text
                className="text-sm flex-1"
                style={{ color: colors.text }}
                numberOfLines={1}
              >
                {linkedOrganization.name}
              </Text>
            </View>
          ) : orgLinkPendingRequest ? (
            <View
              className="flex-row items-start gap-1.5 rounded-[10px] p-2.5"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons
                name="clock-outline"
                size={14}
                color={colors.textSecondary}
              />
              <Text
                className="text-xs flex-1 leading-[17px]"
                style={{ color: colors.textSecondary }}
              >
                Request to join {orgLinkPendingRequest.organizationName} is pending
                review.
              </Text>
            </View>
          ) : isOwner && isVerified ? (
            <>
              <Pressable
                onPress={() => setShowOrgPicker((v) => !v)}
                className="py-2.5 rounded-lg items-center mb-3"
                style={{ backgroundColor: colors.backgroundElement }}
              >
                <Text className="text-[13px] font-semibold" style={{ color: colors.text }}>
                  Request to Join an Organization
                </Text>
              </Pressable>
              {showOrgPicker && (
                <View className="gap-2 mt-2">
                  {eligibleOrganizations.length === 0 ? (
                    <Text className="text-xs" style={{ color: colors.textSecondary }}>
                      No verified organizations available yet.
                    </Text>
                  ) : (
                    eligibleOrganizations.map((org) => (
                      <Pressable
                        key={org.id}
                        onPress={() => handleRequestOrgLink(org.id)}
                        disabled={linkingOrgId === org.id}
                        className="flex-row items-center gap-2 rounded-[10px] p-2.5"
                        style={{
                          backgroundColor: colors.backgroundSecondary,
                          opacity: linkingOrgId === org.id ? 0.6 : 1,
                        }}
                      >
                        <Text className="text-sm flex-1" style={{ color: colors.text }}>
                          {org.name}
                        </Text>
                        <MaterialCommunityIcons
                          name="arrow-right"
                          size={16}
                          color={colors.primary}
                        />
                      </Pressable>
                    ))
                  )}
                </View>
              )}
            </>
          ) : (
            <Text className="text-xs" style={{ color: colors.textSecondary }}>
              {isVerified
                ? "Not linked to an organization."
                : "Verify this facility to request joining an organization."}
            </Text>
          )}

          <View className="h-px my-[18px]" style={{ backgroundColor: colors.border }} />

          <KycSection
            entityType="facility"
            entityId={facility.id}
            kyc={facility.kyc}
            documentTypes={["Facility Permit", "Business Registration", "Other"]}
            canManage={isOwner}
            canView={isOwner}
            canViewReviewer={viewerRole === "admin"}
            onAddDocument={(docType, fileName, imageUri) =>
              addKycDocument("facility", facility.id, docType, fileName, imageUri)
            }
            onRemoveDocument={(id) => removeKycDocument("facility", facility.id, id)}
            onSubmit={() => submitKyc("facility", facility.id)}
          />

          <View className="h-6" />
        </ScrollView>
      </KeyboardAvoidingView>

      <ProfileUpdateRequestModal
        ref={requestModalRef}
        entityType="facility"
        entityId={facility.id}
        currentValues={{
          name: facility.name,
          type: [...facility.type].sort().join(", "),
          location: facility.location,
          region: facility.region,
          address: facility.address ?? null,
          phone: facility.phone ?? null,
          email: facility.email ?? null,
          registrationNumber: facility.registrationNumber ?? null,
        }}
        onSubmitted={() => requestModalRef.current?.dismiss()}
      />

      <OwnershipTransferRequestModal
        ref={ownershipTransferModalRef}
        entityType="facility"
        entityId={facility.id}
        entityName={facility.name}
        onSubmitted={() => ownershipTransferModalRef.current?.dismiss()}
      />

      <RatingSubmitSheet
        ref={ratingSheetRef}
        entityType="facility"
        entityId={facility.id}
        entityLabel={facility.name}
        existingRating={getMyRatingFor("facility", facility.id)}
        onSubmitted={() => ratingSheetRef.current?.dismiss()}
      />

      <PhoneVerificationSheet
        ref={phoneVerificationRef}
        entityType="facility"
        entityId={facility.id}
        phone={phone}
        onVerified={() => phoneVerificationRef.current?.dismiss()}
      />
    </SafeAreaView>
  );
}