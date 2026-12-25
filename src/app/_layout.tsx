import "../global.css";
import { Stack, useRouter, useSegments, ThemeProvider, DefaultTheme, DarkTheme } from "expo-router";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { StatusBar } from "expo-status-bar";
import { AppState, useColorScheme, Platform } from "react-native";
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import { useTheme } from "@/shared/hooks/use-theme";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { useCatalogStore } from "@/features/catalog/hooks/use-catalog-data";
import { useReferenceDataStore } from "@/features/reference-data/hooks/use-reference-data";
import { useAppSettingsStore } from "@/features/app-settings/hooks/use-app-settings";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import { APP_VERSION } from "@/shared/constants/app-version";
import { isOlderVersion } from "@/shared/utils/version";
import { isCurrentlyRestricted } from "@/features/moderation/types/moderation.types";
import { useRxRfqsStore } from "@/features/rxrfqs/hooks/use-rxrfq-data";
import { useDonationStore } from "@/features/donations/hooks/use-donation-data";
import { useMediscopeStore } from "@/features/mediscope/hooks/use-mediscope-data";
import { useRxJobsStore } from "@/features/rxjobs/hooks/use-rxjobs-data";
import { useAdsStore } from "@/features/ads/hooks/use-ads-data";
import { useNotificationStore } from "@/features/notifications/hooks/use-notifications-data";
import { usePushRegistrationStore } from "@/features/notifications/hooks/use-push-registration";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { useBookmarksStore } from "@/features/bookmarks/hooks/use-bookmarks-data";
import { registerForWebPush } from "@/features/notifications/hooks/use-web-push-registration";
import { usePostsStore } from "@/features/posts/hooks/use-posts-data";
import SplashScreen from "@/features/splash/components/splash-screen";
import WebAppShell from "@/shared/components/web-app-shell";
import Toast from "@/shared/components/toast";
import ConfirmDialog from "@/shared/components/confirm-dialog";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { colors, setThemeMode, resolvedTheme } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const isLoading = useAuthStore((state) => state.isLoading);
  const session = useAuthStore((state) => state.session);
  const initialize = useAuthStore((state) => state.initialize);
  const fetchProducts = useCatalogStore((state) => state.fetchProducts);
  const fetchReferenceData = useReferenceDataStore((state) => state.fetchAll);
  const fetchAppSettings = useAppSettingsStore((state) => state.fetchAppSettings);
  const minimumAppVersion = useAppSettingsStore((state) => state.minimumAppVersion);
  const fetchNotificationSettings = useNotificationStore((state) => state.fetchSettings);
  const fetchNotifications = useNotificationStore((state) => state.fetchNotifications);
  const subscribeToNotifications = useNotificationStore((state) => state.subscribeToNotifications);
  const unsubscribeFromNotifications = useNotificationStore((state) => state.unsubscribeFromNotifications);
  const registerForPush = usePushRegistrationStore((state) => state.registerForPush);
  const fetchPermissions = usePermissionsStore((state) => state.fetchPermissions);
  const fetchMyFeatures = usePermissionsStore((state) => state.fetchMyFeatures);
  const fetchBookmarks = useBookmarksStore((state) => state.fetchBookmarks);
  const fetchMyProfile = useProfileStore((state) => state.fetchMyProfile);
  const currentUser = useProfileStore((state) => state.user);
  const fetchFacilities = useProfileStore((state) => state.fetchFacilities);
  const fetchOrganizations = useProfileStore((state) => state.fetchOrganizations);
  const fetchMyFacilityMemberships = useProfileStore((state) => state.fetchMyFacilityMemberships);
  const fetchRxRfqs = useRxRfqsStore((state) => state.fetchRxRfqs);
  const fetchDonations = useDonationStore((state) => state.fetchDonations);
  const fetchMediscopeRequests = useMediscopeStore((state) => state.fetchRequests);
  const fetchJobs = useRxJobsStore((state) => state.fetchJobs);
  const fetchAds = useAdsStore((state) => state.fetchAds);
  const fetchMyReactions = useAdsStore((state) => state.fetchMyReactions);
  const fetchPosts = usePostsStore((state) => state.fetchPosts);
  const fetchMyLikes = usePostsStore((state) => state.fetchMyLikes);
  const fetchMyVotes = usePostsStore((state) => state.fetchMyVotes);
  // const isDark = colorScheme === "dark";

  useEffect(() => {
    initialize();
  }, []);

  useEffect(() => {
    // Products are reference data read by screens all over the app
    // (RxRFQ items, MediScope, the formulary flow) — load it once here
    // rather than have every one of those screens fetch it independently.
    // Same reasoning for facilities/organizations — resolved everywhere
    // avatars and "posted by" rows appear. fetchMyProfile fills in the
    // rest of the signed-in user's own row beyond what the auth store's
    // lightweight sync already applied (license number, bio, etc).
    // fetchMyFacilityMemberships is what actually makes "My Facilities"
    // show anything right after login — without it, facilityMemberships
    // stays empty until the user happens to open a specific facility's
    // own profile screen, which is itself only reachable from that list.
    if (session) {
      fetchProducts();
      fetchReferenceData();
      fetchAppSettings();
      fetchMyProfile();
      fetchFacilities();
      fetchOrganizations();
      fetchMyFacilityMemberships();
      fetchRxRfqs();
      fetchDonations();
      fetchMediscopeRequests();
      fetchJobs();
      fetchAds();
      fetchMyReactions();
      fetchPosts();
      fetchMyLikes();
      fetchMyVotes();
      // Chained, not fired in parallel like the calls above — filtering
      // in fetchNotifications reads whatever's currently in the store's
      // settings state, so it needs the real, persisted settings loaded
      // first rather than racing against the buildDefaultSettings()
      // placeholder still sitting there.
      fetchNotificationSettings().then(() => fetchNotifications());
      fetchPermissions();
      fetchMyFeatures();
      fetchBookmarks();
      subscribeToNotifications(session.user.id);
      // Native and web use genuinely different push mechanisms — see
      // each function's own file for why they can't share one code path.
      if (Platform.OS === "web") {
        registerForWebPush();
      } else {
        registerForPush();
      }
    } else {
      // Explicit teardown on sign-out — otherwise a channel scoped to
      // the previous account's user_id filter would keep running,
      // silently doing nothing useful until the next sign-in calls
      // subscribeToNotifications again (which does clean up any prior
      // channel itself, but there's no reason to leave a dangling
      // connection open in the meantime).
      unsubscribeFromNotifications();
    }
  }, [session]);

  // Apps and tabs stay open for days, so look again when someone comes back to them.
  useEffect(() => {
    if (!session) return;
    let lastChecked = Date.now();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active" || Date.now() - lastChecked < 10 * 60 * 1000) return;
      lastChecked = Date.now();
      fetchAppSettings();
    });
    return () => subscription.remove();
  }, [session, fetchAppSettings]);

  const needsUpdate = isOlderVersion(APP_VERSION, minimumAppVersion);
  const onUpdateScreen = (segments[0] as string) === "update-required";
  const onAuthScreen = segments[0] === "login" || segments[0] === "signup";
  const onRestrictedScreen = segments[0] === "account-restricted";
  const onAcceptTermsScreen = segments[0] === "accept-terms";
  // isCurrentlyRestricted accounts for a suspension that's technically
  // expired but hasn't been cleared by the hourly cron job yet — see
  // that function's own comment. currentUser starts as EMPTY_USER
  // (isBanned/isSuspended both false) before fetchMyProfile resolves,
  // so this never blocks access based on data that hasn't loaded yet.
  const isRestricted = isCurrentlyRestricted(currentUser);
  // currentUser.id is "" until fetchMyProfile resolves (EMPTY_USER),
  // and termsAcceptedAt is undefined by default — without the id
  // check, every signed-in user would look like they'd never accepted
  // for the moment before their real profile loads, since fetchMyProfile
  // isn't part of the isLoading session-check gate above (it's fired
  // separately, fire-and-forget, alongside the rest of the on-auth
  // fetches). New signups already have terms_accepted_at set at
  // creation time by the DB trigger, so this only actually fires for
  // pre-existing accounts that predate this feature.
  const needsTermsAcceptance = !!currentUser.id && !currentUser.termsAcceptedAt;

  useEffect(() => {
    if (isLoading) return; // don't redirect until the initial session check resolves
    if (!session && !onAuthScreen) {
      router.replace("/login");
    } else if (session && onAuthScreen) {
      router.replace("/(tabs)");
    } else if (session && needsUpdate) {
      // Before every other check: an old copy may not be able to load the profile they rely on.
      if (!onUpdateScreen) router.replace("/update-required");
    } else if (session && onUpdateScreen) {
      router.replace("/(tabs)");
    } else if (session && isRestricted && !onRestrictedScreen) {
      router.replace("/account-restricted");
    } else if (session && !isRestricted && onRestrictedScreen) {
      // A suspension could have been lifted (or expired and cleared)
      // while they were already sitting on this screen — don't leave
      // them stuck there once it no longer applies.
      router.replace("/(tabs)");
    } else if (session && !isRestricted && needsTermsAcceptance && !onAcceptTermsScreen) {
      router.replace("/accept-terms");
    } else if (session && !needsTermsAcceptance && onAcceptTermsScreen) {
      router.replace("/(tabs)");
    }
  }, [isLoading, session, segments, needsUpdate, onUpdateScreen, isRestricted, onRestrictedScreen, needsTermsAcceptance, onAcceptTermsScreen]);

  if (isLoading) {
    return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <WebAppShell showChrome={!onAuthScreen}>
          <SplashScreen backgroundColor={colors.background} indicatorColor={colors.primary} />
        </WebAppShell>
      </SafeAreaProvider>
    );
  }

  // Web only: the navigator paints its screens with the navigation theme's
  // background (a light grey by default), which showed as a hairline beside
  // the width-capped content column. Native keeps expo-router's own theming.
  const navTheme = {
    ...(resolvedTheme === "dark" ? DarkTheme : DefaultTheme),
    colors: { ...(resolvedTheme === "dark" ? DarkTheme : DefaultTheme).colors, background: colors.background },
  };
  // A plain function, not a component, so the tree below keeps a stable identity across renders.
  const withNavTheme = (node: React.ReactElement) =>
    Platform.OS === "web" ? <ThemeProvider value={navTheme}>{node}</ThemeProvider> : node;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <WebAppShell showChrome={!onAuthScreen && !onUpdateScreen}>
        {withNavTheme(
        <GestureHandlerRootView style={{ flex: 1 }}>
          <BottomSheetModalProvider>
          <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "none",
              // Web only: the stack card defaults to a light grey that shows as a
              // hairline at the edges of the width-capped content column.
              contentStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
              // animationEnabled: true,
              // animationTypeForReplace: false,
            }}
          >
            <Stack.Screen
              name="login"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="signup"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="(tabs)"
              options={{
                headerShown: false,
                animation: "none",
                // animationEnabled: true,
                // contentStyle: {
                //   backgroundColor: isDark ? "#000000" : "#ffffff",
                // },
              }}
            />
            <Stack.Screen
              name="donations"
              options={{
                headerShown: false,
                animation: "none",
                // animationEnabled: true,
                // contentStyle: {
                //   backgroundColor: isDark ? "#000000" : "#ffffff",
                // },
              }}
            />
            <Stack.Screen
              name="chat"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="jobs"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="posts"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="ads"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="mediscope"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="help"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="profile"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="notifications"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="admin"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="formulary"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="vitals"
              options={{
                headerShown: false,
                animation: "none",
              }}
            />
            <Stack.Screen
              name="settings"
              options={{
                // headerShown: false,
                animation: "none",
                // animationEnabled: true,
                // contentStyle: {
                //   backgroundColor: isDark ? "#000000" : "#ffffff",
                // },
              }}
            />
          </Stack>
          <ConfirmDialog />
        </BottomSheetModalProvider>
      </GestureHandlerRootView>
        )}
      </WebAppShell>
      <Toast />
    </SafeAreaProvider>
  );
}
