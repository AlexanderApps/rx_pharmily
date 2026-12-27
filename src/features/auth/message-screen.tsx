import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageTitle } from "@/shared/layout/page-title";
import { Logo } from "@/shared/ui/logo";
import { StateView, type StateViewProps } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";

interface MessageScreenProps extends Omit<StateViewProps, "action"> {
  action?: { label: string; onPress: () => unknown } | { label: string; href: Href };
  children?: ReactNode;
}

/** The whole window, when there is one thing to know before going on. */
export function MessageScreen({ action, children, ...state }: MessageScreenProps) {
  const press = action && ("href" in action ? () => router.replace(action.href) : action.onPress);
  return (
    <SafeAreaView className="flex-1 bg-page">
      <PageTitle title={state.title} />
      <ScrollView role="main" contentContainerClassName="grow items-center justify-center gap-6 p-4">
        <View className="flex-row items-center gap-3">
          <Logo size={40} />
          <Text className="!text-[18px] font-bold">RxPharmily</Text>
        </View>
        <View className="w-full max-w-[440px] web:md:rounded-2xl web:md:border web:md:border-line web:md:bg-surface">
          <StateView {...state} action={action && { label: action.label, onPress: press }} />
          {children ? <View className="gap-3 px-6 pb-8">{children}</View> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
