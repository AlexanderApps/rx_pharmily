import type React from "react";
import type { DataTableProps } from "@/shared/components/data-table.types";

export type {
  DataTableColumn,
  DataTableDensity,
  DataTableProps,
  DataTableSort,
  DataTableSortDirection,
} from "@/shared/components/data-table.types";

// Native stub. The real table lives in data-table.web.tsx, which Metro
// prefers on web, so native bundles never include the web table code.
// Native screens keep their existing card lists and do not render this.
export default function DataTable<T>(_props: DataTableProps<T>): React.ReactElement | null {
  return null;
}
