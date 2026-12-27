import { createClient } from "npm:@supabase/supabase-js@2";
import { CORS, json } from "../_shared/cors.ts";
import { deleteAccount, type FileRef, type Server } from "./delete-account.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const alone = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, alone);

const server: Server = {
  async whoIs(token) {
    const { data } = await admin.auth.getUser(token);
    return data.user?.email ? { id: data.user.id, email: data.user.email } : null;
  },
  async isPassword(email, password) {
    // Its own client, or the admin one would go on as this person.
    const { error } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, alone).auth.signInWithPassword({ email, password });
    if (!error) return "yes";
    return error.code === "invalid_credentials" ? "no" : "failed";
  },
  async emptyAccount(id) {
    const { data, error } = await admin.rpc("delete_account", { p_user_id: id });
    if (!error) return { files: (data ?? []) as FileRef[] };
    console.error("[delete-account] database:", error.message);
    return { refused: error.message };
  },
  async endSignIn(id) {
    // "true" keeps an empty row, because what they wrote for a facility still points at it.
    const { error } = await admin.auth.admin.deleteUser(id, true);
    if (error) console.error("[delete-account] sign-in:", error.message);
    return !error;
  },
  async removeFiles(bucket, names) {
    const { error } = await admin.storage.from(bucket).remove(names);
    return !error;
  },
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { password } = await req.json().catch(() => ({}));
  try {
    const { status, body } = await deleteAccount(server, token, password);
    return json(body, status);
  } catch (error) {
    console.error("[delete-account]", error);
    return json({ ok: false, error: "try_again" }, 500);
  }
});
