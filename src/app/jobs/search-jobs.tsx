import PermissionGate from "@/shared/components/permission-gate";
import { useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, TextInput, View, Platform} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import Ionicons from "@expo/vector-icons/Ionicons";
import { ThemedView } from "@/shared/components/themed-view";
import Input from "@/shared/components/input";
import { useTheme } from "@/shared/hooks/use-theme";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { useRxJobsStore } from "@/features/rxjobs/hooks/use-rxjobs-data";
import { JobType, JobUrgency } from "@/features/rxjobs/types/rxjobs.types";
import JobListContainer from "@/features/rxjobs/components/job-list-container";
import SearchFilterChip from "@/shared/components/search-filter-chip";
import { useReferenceDataStore } from "@/features/reference-data/hooks/use-reference-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";

const JOB_TYPES: JobType[] = [
  "Locum Shift",
  "Full-Time",
  "Part-Time",
  "MSL / Industrial",
  "Hospital Specialist",
];

function SearchJobsContent() {
  const searchInputRef = useRef<TextInput>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<JobType | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [regionFilter, setRegionFilter] = useState<string | null>(null);
  const [urgentOnly, setUrgentOnly] = useState(false);
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  // Full-screen web only: title above the search field, filter chips wrap instead of scrolling sideways.
  const webSearch = Platform.OS === "web" && breakpoint !== "compact";
  const currentUserId = useAuthStore((state) => state.user?.id);
  const jobs = useRxJobsStore((state) => state.jobs);
  const jobCategories = useReferenceDataStore((state) => state.jobCategories);
  const regions = useReferenceDataStore((state) => state.regions);
  const facilities = useProfileStore((state) => state.facilities);
  const regionByFacilityId = useMemo(() => new Map(facilities.map((f) => [f.id, f.region])), [facilities]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 300);
    return () => clearTimeout(timeout);
  }, []);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (job.isRemoved) return false;
      if (job.status !== "open" && job.postedBy !== currentUserId) return false;
      if (typeFilter && job.jobType !== typeFilter) return false;
      if (categoryFilter && !job.categories.includes(categoryFilter)) return false;
      if (regionFilter) {
        // A job posted by a facility has a real region to check
        // against; a custom/external listing (isCustom, no
        // facilityId) has none, so this falls back to a substring
        // match on its free-text location — the only thing available
        // for those.
        const facilityRegion = job.facilityId ? regionByFacilityId.get(job.facilityId) : undefined;
        const matches = facilityRegion
          ? facilityRegion === regionFilter
          : job.location.toLowerCase().includes(regionFilter.toLowerCase());
        if (!matches) return false;
      }
      if (urgentOnly && job.urgency !== ("Immediate" as JobUrgency))
        return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.companyName.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q)
      );
    });
  }, [jobs, search, typeFilter, categoryFilter, regionFilter, urgentOnly, currentUserId, regionByFacilityId]);

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ThemedView
          style={{
            paddingHorizontal: 20,
            paddingBottom: 16,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          {webSearch ? (
            <View style={{ marginTop: 20 }}>
              <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>Search jobs</Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>Find open pharmacy roles</Text>
            </View>
          ) : null}
          <ThemedView
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginTop: 16,
            }}
          >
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

            <ThemedView style={{ flex: 1 }}>
              <Input
                ref={searchInputRef}
                placeholder="Search jobs, companies, locations..."
                value={search}
                onChangeText={setSearch}
                variant="flat"
                size="medium"
                returnKeyType="search"
                borderRadius={10}
                inputContainerStyle={{ paddingHorizontal: 14 }}
                leftIcon={
                  <Ionicons
                    name="search"
                    size={20}
                    color={colors.textSecondary}
                  />
                }
                rightIcon={
                  search ? (
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={colors.textSecondary}
                    />
                  ) : undefined
                }
                onRightIconPress={() => setSearch("")}
              />
            </ThemedView>
          </ThemedView>
        </ThemedView>

        {/* Filter chips */}
        <View style={webSearch ? undefined : { height: 52 }}>
          <ScrollView
            horizontal={!webSearch}
            scrollEnabled={!webSearch}
            style={webSearch ? { flexGrow: 0 } : undefined}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              flexWrap: webSearch ? "wrap" : "nowrap",
              paddingHorizontal: webSearch ? 20 : 16,
              paddingVertical: 10,
              gap: 8,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <SearchFilterChip
              label="Hiring Immediately"
              icon="lightning-bolt-outline"
              active={urgentOnly}
              activeColor={colors.error}
              onPress={() => setUrgentOnly((v) => !v)}
            />

            {JOB_TYPES.map((type) => (
              <SearchFilterChip
                key={type}
                label={type}
                active={typeFilter === type}
                onPress={() => setTypeFilter(typeFilter === type ? null : type)}
              />
            ))}

            {jobCategories.map((category) => (
              <SearchFilterChip
                key={category.id}
                label={category.name}
                active={categoryFilter === category.name}
                onPress={() => setCategoryFilter(categoryFilter === category.name ? null : category.name)}
              />
            ))}

            {regions.map((region) => (
              <SearchFilterChip
                key={region.id}
                label={region.name}
                active={regionFilter === region.name}
                onPress={() => setRegionFilter(regionFilter === region.name ? null : region.name)}
              />
            ))}
          </ScrollView>
        </View>

        {/* Results */}
        <ThemedView style={{ flex: 1 }}>
          <JobListContainer
            jobs={results}
            onCardPress={(id) => {
              const isOwner = results.find((j) => j.id === id)?.postedBy === currentUserId;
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
export default function SearchJobs() {
  return (
    <PermissionGate permission="jobs.view" featureName="Jobs">
      <SearchJobsContent />
    </PermissionGate>
  );
}
