import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { HAS_SUPABASE, SUPABASE_ANON_KEY, SUPABASE_URL } from "../env";

/** Client acting as the signed-in user (RLS applies). Returns null when not signed in. */
export async function userClient() {
  if (!HAS_SUPABASE) return null;
  const store = await cookies();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        for (const { name, value, options } of list) store.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, user: data.user } : null;
}

/** Service-role client. Bypasses RLS: server code only, always filter by user_id. */
export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!HAS_SUPABASE || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}
