import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { actionsFor, phonePlace, type PageInfo } from "./page-info";
import { PageTitle } from "./page-title";
import { PhoneBar, PhoneFloatingButton } from "./phone-bar";
import { PhoneHeader } from "./phone-header";
import { PhoneTabs } from "./phone-tabs";
import { TopBar } from "./top-bar";
import { useLayout } from "./use-layout";

interface PageProps extends PageInfo {
  /** Home, Apps and Account: a large title, no back arrow, and the tabs at the bottom. */
  isTab?: boolean;
  /** Instead of the title on a phone, such as a search field. */
  phoneHeader?: ReactNode;
  children: ReactNode;
}

/** What every screen starts with. It brings the one top bar on a PC, and the header and buttons on a phone. */
export function Page({ isTab = false, phoneHeader, children, ...info }: PageProps) {
  const layout = useLayout();
  if (layout !== "phone") {
    return (
      <View className="flex-1">
        <PageTitle title={info.title} />
        <TopBar {...info} actions={actionsFor("pc", info.actions)} />
        <View role="main" className="min-h-0 flex-1">
          {children}
        </View>
      </View>
    );
  }
  const actions = actionsFor("phone", info.actions);
  const floating = actions.find((action) => phonePlace(action) === "floating");
  return (
    <SafeAreaView className="flex-1 bg-page" edges={["top", "left", "right"]}>
      <PageTitle title={info.title} />
      <KeyboardAvoidingView className="flex-1" behavior="padding" enabled={Platform.OS !== "web"}>
        <PhoneHeader {...info} actions={actions} isTab={isTab}>
          {phoneHeader}
        </PhoneHeader>
        <View role="main" className="min-h-0 flex-1">
          {children}
          {floating ? <PhoneFloatingButton action={floating} /> : null}
        </View>
        <PhoneBar actions={actions.filter((action) => phonePlace(action) === "bar")} total={info.total} />
      </KeyboardAvoidingView>
      {isTab ? <PhoneTabs /> : null}
    </SafeAreaView>
  );
}
