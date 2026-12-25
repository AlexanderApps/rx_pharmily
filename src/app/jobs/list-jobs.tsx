import PermissionGate from "@/shared/components/permission-gate";
import { useMemo, useState } from "react";
import { router } from "expo-router";
import { Pressable, Platform} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { WebListHeader } from "@/shared/components/web-hub";

import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@/shared/hooks/use-theme";
import { isJobPastDeadline } from "@/shared/utils/deadline";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { ThemedView } from "@/shared/components/themed-view";
import SearchButton from "@/shared/components/search-button";
import SearchFilterChip from "@/shared/components/search-filter-chip";
import MoreMenu from "@/shared/components/more-menu";
import JobListContainer from "@/features/rxjobs/components/job-list-container";
import { useRxJobsStore } from "@/features/rxjobs/hooks/use-rxjobs-data";
import { JobUrgency } from "@/features/rxjobs/types/rxjobs.types";

function ListJobsContent() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const hasPermission = usePermissionsStore((state) => state.hasPermission);
  // A selector that returns the boolean (not the hasPermission function) so the header action
  // appears when permissions load after the first render; React Compiler would otherwise cache it.
  const canUsePrimaryAction = usePermissionsStore((state) => state.hasPermission("jobs.post"));
  // Full-screen web only: title + search + filters header. Phones keep the original header.
  const webList = Platform.OS === "web" && breakpoint !== "compact";
  const currentUserId = useAuthStore((state) => state.user?.id);
  const jobs = useRxJobsStore((state) => state.jobs);
  const [urgentOnly, setUrgentOnly] = useState(false);
  const visibleJobs = useMemo(
    () =>
      jobs.filter(
        (j) =>
          !j.isRemoved &&
          ((j.status === "open" && !isJobPastDeadline(j.applicationDeadline)) || j.postedBy === currentUserId) &&
          (!urgentOnly || j.urgency === ("Immediate" as JobUrgency)),
      ),
    [jobs, currentUserId, urgentOnly],
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {webList ? (
          <WebListHeader
            title="RxJobs"
            subtitle="Browse open pharmacy roles"
            searchPlaceholder="Search jobs, companies, locations..."
            onSearchPress={() => router.push("/jobs/search-jobs")}
            primaryAction={
              canUsePrimaryAction
                ? { label: "Post a job", icon: "plus", onPress: () => router.push("/jobs/post-job") }
                : undefined
            }
            filters={
              <SearchFilterChip
                label="Hiring Immediately"
                icon="lightning-bolt-outline"
                active={urgentOnly}
                activeColor={colors.error}
                onPress={() => setUrgentOnly((v) => !v)}
                />
            }
          />
        ) : (
          <>
        {/* Header */}
        <ThemedView
          style={{
            paddingHorizontal: 20,
            paddingBottom: 16,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <ThemedView
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginTop: 16,
            }}
          >
            {/* Back Button */}
            {Platform.OS !== "web" && (
            <Pressable
              onPress={() => router.back()}
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: colors.backgroundElement,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>
            )}

            {/* Search */}
            <ThemedView style={{ flex: 1 }}>
              <SearchButton
                placeholder="Search jobs..."
                onPress={() => {
                  router.push("/jobs/search-jobs");
                }}
                variant="default"
              />
            </ThemedView>

            {/* More Menu */}
            <MoreMenu
              iconColor={colors.text}
              style={{ backgroundColor: colors.backgroundElement }}
              items={[
                {
                  label: "Post a Job",
                  icon: "add-outline",
                  onPress: () => router.push("/jobs/post-job"),
                },
              ]}
            />
          </ThemedView>
        </ThemedView>

        {/* Quick Filters */}
        <ThemedView style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <SearchFilterChip
            label="Hiring Immediately"
            icon="lightning-bolt-outline"
            active={urgentOnly}
            activeColor={colors.error}
            onPress={() => setUrgentOnly((v) => !v)}
          />
        </ThemedView>

          </>
        )}

        {/* Screen Content Feed */}
        <ThemedView style={{ flex: 1 }}>
          <JobListContainer
            jobs={visibleJobs}
            onCardPress={(id) => {
              const isOwner = jobs.find((j) => j.id === id)?.postedBy === currentUserId;
              router.push({
                pathname: isOwner ? "/jobs/job-details" : "/jobs/job-market-details",
                params: { id },
              });
            }}
          />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

// The hub is gated, but this page can also be opened directly by its address.
export default function ListJobs() {
  return (
    <PermissionGate permission="jobs.view" featureName="Jobs">
      <ListJobsContent />
    </PermissionGate>
  );
}
