import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";

/** An ERPNext that wants to connect. It signed in with a code and accepted the terms. */
export interface ErpRequest {
  id: string;
  email: string;
  site: string | null;
  createdAt: string;
  /** The facility with the same email. */
  suggested: { id: string; name: string } | null;
}

export interface ErpConnection {
  id: string;
  name: string;
  email: string;
  since: string;
  lastPrices: string | null;
}

export interface ErpFacility {
  id: string;
  name: string;
  place: string;
}

export const erpKeys = {
  requests: ["admin", "erp", "requests"],
  connections: ["admin", "erp", "connections"],
  facilities: (search: string) => ["admin", "erp", "facilities", search],
};

interface RequestRow {
  id: string;
  email: string;
  erp_site: string | null;
  created_at: string;
  suggested: { id: string; name: string } | null;
}

export async function fetchErpRequests(signal: AbortSignal): Promise<ErpRequest[]> {
  const rows = await run<RequestRow[]>(
    "ERP requests",
    supabase
      .from("erp_connection_requests")
      .select("id, email, erp_site, created_at, suggested:facilities!suggested_facility_id(id, name)")
      .eq("status", "pending")
      .order("created_at")
      .abortSignal(signal)
      .overrideTypes<RequestRow[], { merge: false }>(),
  );
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    site: row.erp_site?.replace(/^https?:\/\//, "").replace(/\/$/, "") || null,
    createdAt: row.created_at,
    suggested: row.suggested,
  }));
}

interface ConnectionRow {
  facility_id: string;
  facility_name: string;
  email: string;
  linked_at: string;
  last_prices_at: string | null;
}

export async function fetchErpConnections(signal: AbortSignal): Promise<ErpConnection[]> {
  const rows = (await run<unknown>("ERP connections", supabase.rpc("erp_connections").abortSignal(signal))) as ConnectionRow[];
  return rows.map((row) => ({
    id: row.facility_id,
    name: row.facility_name,
    email: row.email,
    since: row.linked_at,
    lastPrices: row.last_prices_at,
  }));
}

const FEW = 8;

/** By name. The first ones when nothing is typed. */
export async function searchFacilities(text: string, signal: AbortSignal): Promise<ErpFacility[]> {
  let query = supabase.from("facilities").select("id, name, location, region").is("deleted_at", null).order("name").limit(FEW);
  const pattern = searchPattern(text);
  if (pattern) query = query.ilike("name", pattern);
  const rows = await run<{ id: string; name: string; location: string | null; region: string | null }[]>("facilities", query.abortSignal(signal));
  return rows.map(({ id, name, location, region }) => ({ id, name, place: [location, region].filter(Boolean).join(", ") }));
}

export const connectErp = (requestId: string, facilityId: string) =>
  run("connect ERP", supabase.rpc("approve_erp_connection", { p_request_id: requestId, p_facility_id: facilityId }));

export const rejectErp = (requestId: string, reason: string) =>
  run("reject ERP", supabase.rpc("reject_erp_connection", { p_request_id: requestId, p_reason: reason }));

export const disconnectErp = (facilityId: string) => run("disconnect ERP", supabase.rpc("unlink_facility_connector", { p_facility_id: facilityId }));

const DAY = 24 * 60 * 60_000;

/** Prices come in every day, so after three days something is wrong. */
export const isQuiet = (lastPrices: string | null, now = Date.now()): boolean => !!lastPrices && now - new Date(lastPrices).getTime() > 3 * DAY;
