import { router, type Href } from "expo-router";
import { ViewTabs } from "@/shared/ui/view-tabs";

const PAGES = { suggestions: "/admin/formulary", medicines: "/admin/medicines" } as const;

/** The two sides of the formulary: what people suggest, and what is in it. */
export const FormularyTabs = ({ value }: { value: keyof typeof PAGES }) => (
  <ViewTabs
    label="Show"
    views={[
      { value: "suggestions", label: "Suggestions" },
      { value: "medicines", label: "All medicines" },
    ]}
    value={value}
    onChange={(next) => {
      if (next !== value) router.replace(PAGES[next as keyof typeof PAGES] as Href);
    }}
  />
);
