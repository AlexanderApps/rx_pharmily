import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Page } from "./page";
import type { PageInfo } from "./page-info";

interface WorkTableProps {
  page: PageInfo;
  /** Tabs, search and filters, in one row on a PC. */
  tools?: ReactNode;
  children: ReactNode;
}

/** One wide table to sort, tick and work through. Its rows are cards on a phone. */
export function WorkTable({ page, tools, children }: WorkTableProps) {
  return (
    <Page {...page}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 p-4 pb-24 web:md:gap-4 web:md:p-6">
        {tools ? (
          <View className="gap-3 web:md:min-h-[46px] web:md:flex-row web:md:items-center">{tools}</View>
        ) : null}
        {children}
      </ScrollView>
    </Page>
  );
}
