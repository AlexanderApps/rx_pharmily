import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { signIn, signOut, useSessionStore } from "@/features/auth/session-store";
import { fetchOpenRxRfqs, rxRfqKeys, type RxRfqListItem } from "@/features/rxrfqs/api";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { useLayout } from "@/shared/layout/use-layout";
import { useThemeStore, type ThemeMode } from "@/shared/theme/theme-store";
import { useTheme } from "@/shared/theme/use-theme";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";

// Stage 1 test page: proves sign-in, colours, layout sizes, paging and errors with real
// RxRFQs. Stages 2 and 3 replace all of it with the real parts and screens.
export default function TestPage() {
  const { session, isReady } = useSessionStore();
  return (
    <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
      <View className="w-full max-w-[640px] flex-1 self-center px-4">
        <ThemeRow />
        {!isReady ? <Busy label="Starting" /> : session ? <RxRfqList /> : <SignInForm />}
      </View>
    </SafeAreaView>
  );
}

const MODES: ThemeMode[] = ["system", "light", "dark"];

function ThemeRow() {
  const layout = useLayout();
  const { themeMode, setThemeMode } = useThemeStore();
  return (
    <View className="flex-row flex-wrap items-center gap-2 py-3">
      <Text kind="small" tone="faint" className="mr-auto">
        Stage 1 test page, {layout} layout
      </Text>
      <Link href="/parts" className="px-2 py-2">
        <Text kind="small" tone="primary" className="font-semibold">
          See the parts
        </Text>
      </Link>
      {MODES.map((mode) => (
        <Pressable
          key={mode}
          role="button"
          aria-pressed={mode === themeMode}
          onPress={() => setThemeMode(mode)}
          className={`rounded-lg px-3 py-2 ${mode === themeMode ? "bg-tint" : "bg-sunken"}`}
        >
          <Text kind="small" tone={mode === themeMode ? "primary" : "quiet"} className="font-semibold capitalize">
            {mode}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function SignInForm() {
  const { colors } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setMessage("Enter your email and password.");
    setIsBusy(true);
    setMessage(await signIn(email, password));
    setIsBusy(false);
  };

  const field = "h-12 rounded-xl border border-strong bg-surface px-3.5 text-[16px] text-text";
  return (
    <View className="gap-3 pt-6">
      <Text kind="title" role="heading">
        Sign in
      </Text>
      <TextInput
        aria-label="Email"
        placeholder="Email"
        placeholderTextColor={colors.faint}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        className={field}
      />
      <TextInput
        aria-label="Password"
        placeholder="Password"
        placeholderTextColor={colors.faint}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        autoComplete="current-password"
        secureTextEntry
        className={field}
      />
      {message ? (
        <Text tone="red" role="alert">
          {message}
        </Text>
      ) : null}
      <Button label={isBusy ? "Signing in" : "Sign in"} onPress={submit} disabled={isBusy} />
    </View>
  );
}

function RxRfqList() {
  const { colors } = useTheme();
  const list = usePagedList(rxRfqKeys.open(), fetchOpenRxRfqs);

  if (list.isLoading) return <Busy label="Loading requests" />;
  if (list.error) {
    return (
      <View className="items-center gap-3 pt-16">
        <Text role="alert">{list.error.message}</Text>
        <Button label="Try again" onPress={list.refresh} />
      </View>
    );
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <Row item={item} />}
      contentContainerClassName="gap-2.5 pb-10"
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.6}
      refreshControl={
        <RefreshControl refreshing={list.isRefreshing} onRefresh={list.refresh} tintColor={colors.primary} />
      }
      ListHeaderComponent={
        <View className="flex-row flex-wrap items-center gap-2 py-2">
          <View className="mr-auto">
            <Text kind="title" role="heading">
              Open RxRFQs
            </Text>
            <Text kind="label" tone={list.refreshError ? "amber" : "quiet"}>
              {list.refreshError
                ? "Couldn't refresh. These may be out of date."
                : `${list.items.length} loaded${list.hasMore ? ", more below" : ", that's all"}`}
            </Text>
          </View>
          <Button label="Refresh" kind="quiet" onPress={list.refresh} />
          <Button label="Sign out" kind="quiet" onPress={signOut} />
        </View>
      }
      ListEmptyComponent={
        <Text tone="quiet" className="py-10 text-center">
          {"No open requests, or this account can't see them."}
        </Text>
      }
      ListFooterComponent={
        list.moreError ? (
          <View className="items-center gap-2 py-4">
            <Text role="alert">{list.moreError.message}</Text>
            <Button label="Try again" onPress={list.retryMore} />
          </View>
        ) : list.isLoadingMore ? (
          <Busy label="Loading more" />
        ) : null
      }
    />
  );
}

function Row({ item }: { item: RxRfqListItem }) {
  return (
    <View className="gap-1 rounded-2xl border border-line bg-card p-3.5">
      <View className="flex-row items-center gap-2">
        <Text kind="small" tone="rfq" className="font-semibold">
          {item.code}
        </Text>
        <Text kind="small" tone="amber" className="ml-auto font-semibold">
          Closes {formatShortDate(item.deadline)}
        </Text>
      </View>
      <Text kind="strong" numberOfLines={2}>
        {item.title}
      </Text>
      <Text kind="label" tone="quiet" numberOfLines={1}>
        {[item.facilityName, item.facilityLocation].filter(Boolean).join(", ")} · {item.itemCount}{" "}
        {item.itemCount === 1 ? "item" : "items"}
      </Text>
    </View>
  );
}

function Busy({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View className="items-center py-10">
      <ActivityIndicator color={colors.primary} aria-label={label} />
    </View>
  );
}

function Button({
  label,
  onPress,
  kind = "main",
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: "main" | "quiet";
  disabled?: boolean;
}) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      disabled={disabled}
      className={`h-12 items-center justify-center rounded-xl px-4 web:md:h-9 web:md:rounded-lg ${kind === "main" ? "bg-primary" : "bg-sunken"}`}
    >
      <Text tone={kind === "main" ? "onPrimary" : "text"} className="font-semibold">
        {label}
      </Text>
    </Pressable>
  );
}
