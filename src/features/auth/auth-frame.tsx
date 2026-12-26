import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageTitle } from "@/shared/layout/page-title";
import { useLayout } from "@/shared/layout/use-layout";
import { AppTile, type AppName } from "@/shared/ui/app-label";
import { Button, type ButtonProps } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/icon-button";
import { Logo } from "@/shared/ui/logo";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";

interface AuthFrameProps {
  title: string;
  /** Under the title: what to do, or the way to the other page. */
  note?: ReactNode;
  /** The main button. At the bottom of a phone's screen, under the form everywhere else. */
  action: Pick<ButtonProps, "label" | "busyLabel" | "onPress">;
  /** Under the main button. */
  after?: ReactNode;
  /** The page before this one. Leave out for the first, which shows the logo. */
  back?: Href;
  /** Instead of going to the page before, for the second step of a form. */
  onBack?: () => void;
  children?: ReactNode;
}

/** Signing in, creating an account and a new password: the form on the left of a PC, what the app is for on the right. */
export function AuthFrame(props: AuthFrameProps) {
  const layout = useLayout();
  return (
    <SafeAreaView className="flex-1 bg-page web:md:bg-surface" edges={["top", "left", "right", "bottom"]}>
      <PageTitle title={props.title} />
      <KeyboardAvoidingView className="flex-1" behavior="padding" enabled={Platform.OS !== "web"}>
        {layout !== "phone" ? <LargeAuth {...props} /> : props.back ? <PhoneStep {...props} /> : <PhoneStart {...props} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Heading({ title, note, isCentered }: { title: string; note?: ReactNode; isCentered?: boolean }) {
  return (
    <View className={isCentered ? "items-center gap-0.5" : "gap-0.5"}>
      <Text role="heading" aria-level={1} className="!text-[24px] font-bold !leading-8 web:md:!text-[28px] web:md:!leading-9">
        {title}
      </Text>
      {typeof note === "string" ? <Text tone="quiet" className={isCentered ? "text-center" : ""}>{note}</Text> : note}
    </View>
  );
}

const LegalLinks = ({ isCentered }: { isCentered?: boolean }) => (
  <View className={`flex-row gap-6 ${isCentered ? "justify-center" : ""}`}>
    <TextLink label="Terms" href={"/terms" as Href} isQuiet />
    <TextLink label="Privacy" href={"/privacy" as Href} isQuiet />
  </View>
);

function PhoneStart({ note, action, after, children }: AuthFrameProps) {
  return (
    <ScrollView role="main" keyboardShouldPersistTaps="handled" contentContainerClassName="grow gap-5 px-5 pb-5 pt-10">
      <View className="items-center gap-3 pb-3">
        <Logo size={84} />
        <Heading title="RxPharmily" note="Sign in to continue" isCentered />
      </View>
      {children}
      <Button {...action} />
      {after}
      {note ? <View className="items-center">{note}</View> : null}
      <View className="mt-auto pt-6">
        <LegalLinks isCentered />
      </View>
    </ScrollView>
  );
}

function PhoneStep({ title, note, action, after, back, onBack, children }: AuthFrameProps) {
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace(back as Href)));
  return (
    <>
      <View className="min-h-14 flex-row items-center gap-1 border-b border-line px-1">
        <IconButton icon="arrow-left" label="Back" isStrong onPress={goBack} />
        <Text role="heading" aria-level={1} className="!text-[18px] font-bold !leading-6">
          {title}
        </Text>
      </View>
      <ScrollView role="main" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-6 pt-4">
        {typeof note === "string" ? <Text tone="quiet">{note}</Text> : null}
        {children}
        {after}
        {typeof note === "string" ? null : note}
      </ScrollView>
      <View className="border-t border-line px-4 pb-3 pt-3">
        <Button {...action} />
      </View>
    </>
  );
}

function LargeAuth({ title, note, action, after, onBack, children }: AuthFrameProps) {
  return (
    <View className="flex-1 flex-row">
      <View className="flex-1 web:lg:w-1/2 web:lg:flex-none">
        <View className="flex-row items-center gap-3 px-10 pt-10">
          <Logo size={34} />
          <Text className="!text-[18px] font-bold">RxPharmily</Text>
        </View>
        <ScrollView role="main" contentContainerClassName="grow items-center justify-center px-10 py-8">
          <View className="w-full max-w-[380px] gap-4">
            {onBack ? (
              <View className="-ml-2 flex-row">
                <Button kind="plain" icon="arrow-left" label="Back" onPress={onBack} />
              </View>
            ) : null}
            <Heading title={title} note={note} />
            {children}
            <Button {...action} />
            {after}
          </View>
        </ScrollView>
        <View className="px-10 pb-8">
          <LegalLinks />
        </View>
      </View>
      <About />
    </View>
  );
}

const POINTS: { app: AppName; title: string; text: string }[] = [
  { app: "rfq", title: "Ask once, compare every quote", text: "Send one RxRFQ and see prices side by side." },
  { app: "mediscope", title: "Find what is out of stock", text: "MediScope asks nearby pharmacies for you." },
  { app: "donation", title: "Share surplus before it expires", text: "Give and claim medicine with verified facilities." },
];

function About() {
  return (
    <View className="hidden w-1/2 justify-center gap-10 border-l border-line bg-page px-16 web:lg:flex">
      <Logo size={112} />
      <Text role="heading" aria-level={2} className="max-w-[440px] !text-[28px] font-bold !leading-9">
        Pharmacies in Ghana, buying, finding and sharing medicine together
      </Text>
      <View className="gap-5">
        {POINTS.map(({ app, title, text }) => (
          <View key={app} className="flex-row items-center gap-3.5">
            <AppTile app={app} />
            <View className="shrink">
              <Text kind="section">{title}</Text>
              <Text tone="quiet">{text}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
