import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { signIn, signOut, useSessionStore } from "@/features/auth/session-store";
import { fetchOpenRxRfqs, rxRfqKeys } from "@/features/rxrfqs/api";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { useLayout } from "@/shared/layout/use-layout";
import { useThemeStore, type ThemeMode } from "@/shared/theme/theme-store";
import { useTheme } from "@/shared/theme/use-theme";
import { Button } from "@/shared/ui/button";
import { ListEnd } from "@/shared/ui/list-end";
import { ListRow } from "@/shared/ui/list-row";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { formatShortDate } from "@/shared/utils/format-date";
import { timeLeft } from "@/shared/utils/time-left";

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) return setMessage("Enter your email and password.");
    setMessage(await signIn(email, password));
  };

  return (
    <View className="gap-4 pt-6">
      <Text kind="title" role="heading">
        Sign in
      </Text>
      <TextField
        label="Email"
        value={email}
        onChange={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <TextField
        label="Password"
        value={password}
        onChange={setPassword}
        onSubmitEditing={submit}
        autoCapitalize="none"
        autoComplete="current-password"
        error={message}
        isSecret
      />
      <Button label="Sign in" busyLabel="Signing in" onPress={submit} />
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
      renderItem={({ item }) => (
        <ListRow
          top={item.code}
          title={item.title}
          note={`${item.facilityName} · ${item.itemCount} ${item.itemCount === 1 ? "item" : "items"}`}
          end={formatShortDate(item.deadline)}
          isSoon={timeLeft(item.deadline).state === "soon"}
        />
      )}
      contentContainerClassName="gap-2.5 pb-10 web:md:gap-0"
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
          <Button label="Refresh" kind="outline" onPress={list.refresh} />
          <Button label="Sign out" kind="plain" onPress={signOut} />
        </View>
      }
      ListEmptyComponent={
        <Text tone="quiet" className="py-10 text-center">
          {"No open requests, or this account can't see them."}
        </Text>
      }
      ListFooterComponent={<ListEnd list={list} />}
    />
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
