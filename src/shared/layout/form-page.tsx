import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/shared/ui/text";
import { Page } from "./page";
import type { PageInfo } from "./page-info";
import { useLayout } from "./use-layout";

interface FormPageProps {
  page: PageInfo;
  children: ReactNode;
  /** Beside the form on a PC and under it everywhere else: who sees it, what is still missing. */
  aside?: ReactNode;
}

export function FormPage({ page, children, aside }: FormPageProps) {
  const layout = useLayout();
  const isBeside = layout === "pc" || layout === "large";
  return (
    <Page {...page}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={`w-full gap-6 self-center p-4 pb-8 web:md:gap-4 web:md:p-6 ${isBeside ? "max-w-[1280px] flex-row items-start" : "max-w-[860px]"}`}
      >
        <View className={`gap-6 web:md:gap-4 ${isBeside ? "min-w-0 flex-1" : ""}`}>{children}</View>
        {aside ? <View className={`gap-6 web:md:gap-4 ${isBeside ? "sticky top-6 w-[300px]" : ""}`}>{aside}</View> : null}
      </ScrollView>
    </Page>
  );
}

interface FormSectionProps {
  title: string;
  /** At the end of the title's line, such as "Add item". */
  action?: ReactNode;
  children: ReactNode;
}

/** A white card on a PC. On a phone the fields stand straight on the page. */
export function FormSection({ title, action, children }: FormSectionProps) {
  return (
    <View className="gap-3.5 web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface web:md:p-[18px]">
      <View className="min-h-6 flex-row items-center gap-2">
        <Text kind="strong" role="heading" aria-level={2} className="mr-auto shrink !text-[16px] web:md:!text-body-pc">
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

interface FieldRowProps {
  children: ReactNode[];
  /** How wide each is on a PC, compared with the others. The same when left out. */
  widths?: number[];
  /** Two short ones, such as dates, also fit side by side on a phone. */
  isRowOnPhone?: boolean;
}

/** Fields side by side on a PC, one under the other on a phone. */
export function FieldRow({ children, widths, isRowOnPhone = false }: FieldRowProps) {
  const layout = useLayout();
  return (
    <View className={`gap-3.5 ${isRowOnPhone ? "flex-row" : "web:md:flex-row"}`}>
      {children.map((child, index) => (
        <View
          key={index}
          className={`min-w-0 ${isRowOnPhone ? "flex-1" : "web:md:flex-1"}`}
          style={widths && layout !== "phone" ? { flexGrow: widths[index] } : undefined}
        >
          {child}
        </View>
      ))}
    </View>
  );
}
