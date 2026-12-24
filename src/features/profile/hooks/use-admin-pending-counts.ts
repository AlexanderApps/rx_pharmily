import { useEffect, useMemo } from "react";
import { useAdsStore } from "@/features/ads/hooks/use-ads-data";
import { useRxLinkStore } from "@/features/rxlink/hooks/use-rxlink-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";

export interface AdminPendingCounts {
  kyc: number;
  facilityOrg: number;
  ads: number;
  rxlink: number;
}

// The admin sidebar mounts this on every page, so the fetches below must run
// once per session, not once per mount. The admin hub still fetches for itself.
let didFetch = false;

/** Pending counts for the web sidebar's admin group. Same definitions as the
 *  admin hub (app/admin/index.tsx), read from the same stores. When `enabled`
 *  is false (not an admin) nothing is fetched and every count is 0. */
export function useAdminPendingCounts(enabled: boolean): AdminPendingCounts {
  const ads = useAdsStore((s) => s.ads);
  const rxlinkRequests = useRxLinkStore((s) => s.requests);
  const fetchRxLinkRequests = useRxLinkStore((s) => s.fetchRequests);

  const user = useProfileStore((s) => s.user);
  const facilities = useProfileStore((s) => s.facilities);
  const organizations = useProfileStore((s) => s.organizations);
  const usersForKycReview = useProfileStore((s) => s.usersForKycReview);
  const fetchUsersForKycReview = useProfileStore((s) => s.fetchUsersForKycReview);
  const facilityCreation = useProfileStore((s) => s.facilityCreationRequests);
  const organizationCreation = useProfileStore((s) => s.organizationCreationRequests);
  const facilityMembership = useProfileStore((s) => s.facilityMembershipRequests);
  const organizationMembership = useProfileStore((s) => s.organizationMembershipRequests);
  const facilityOrganization = useProfileStore((s) => s.facilityOrganizationRequests);
  const fetchFacilityCreation = useProfileStore((s) => s.fetchFacilityCreationRequests);
  const fetchOrganizationCreation = useProfileStore((s) => s.fetchOrganizationCreationRequests);
  const fetchFacilityMembership = useProfileStore((s) => s.fetchFacilityMembershipRequests);
  const fetchOrganizationMembership = useProfileStore((s) => s.fetchOrganizationMembershipRequests);
  const fetchFacilityOrganization = useProfileStore((s) => s.fetchFacilityOrganizationRequests);

  useEffect(() => {
    if (!enabled || didFetch) return;
    didFetch = true;
    fetchFacilityCreation();
    fetchOrganizationCreation();
    fetchFacilityMembership();
    fetchOrganizationMembership();
    fetchFacilityOrganization();
    fetchUsersForKycReview();
    fetchRxLinkRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return useMemo(() => {
    if (!enabled) return { kyc: 0, facilityOrg: 0, ads: 0, rxlink: 0 };
    const kycStatuses = [
      user.kyc.status,
      ...usersForKycReview.map((u) => u.kyc.status),
      ...facilities.map((f) => f.kyc.status),
      ...organizations.map((o) => o.kyc.status),
    ];
    return {
      kyc: kycStatuses.filter((s) => s === "pending").length,
      facilityOrg: [
        ...facilityCreation,
        ...organizationCreation,
        ...facilityMembership,
        ...organizationMembership,
        ...facilityOrganization,
      ].filter((r) => r.status === "pending").length,
      ads: ads.filter((a) => a.status === "pending").length,
      rxlink: rxlinkRequests.filter((r) => r.status === "pending").length,
    };
  }, [
    enabled,
    user,
    usersForKycReview,
    facilities,
    organizations,
    facilityCreation,
    organizationCreation,
    facilityMembership,
    organizationMembership,
    facilityOrganization,
    ads,
    rxlinkRequests,
  ]);
}
