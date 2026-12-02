import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Server-only client. Never import from a Client Component or expose its key. */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Public support is not configured on the server.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
