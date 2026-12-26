import { router, type Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageTitle } from "@/shared/layout/page-title";
import { IconButton } from "@/shared/ui/icon-button";
import { Text } from "@/shared/ui/text";
import type { LegalText } from "./texts";

/** Open to everyone, because people read it before they have an account. */
export function LegalScreen({ text }: { text: LegalText }) {
  return (
    <SafeAreaView className="flex-1 bg-page web:md:bg-surface" edges={["top", "left", "right"]}>
      <PageTitle title={text.title} />
      <View className="min-h-14 flex-row items-center gap-1 border-b border-line px-1">
        <IconButton
          icon="arrow-left"
          label="Back"
          isStrong
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/" as Href))}
        />
        <Text role="heading" aria-level={1} className="!text-[18px] font-bold !leading-6">
          {text.title}
        </Text>
      </View>
      <ScrollView role="main" contentContainerClassName="w-full max-w-[720px] gap-6 self-center px-5 pb-12 pt-5">
        <Text kind="help" tone="faint">
          {text.intro}
        </Text>
        {text.sections.map((section) => (
          <View key={section.heading} className="gap-2">
            <Text kind="section" role="heading" aria-level={2}>
              {section.heading}
            </Text>
            {section.body.map((paragraph) => (
              <Text key={paragraph} tone="quiet" className="leading-6">
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
