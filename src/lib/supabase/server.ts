import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export function supabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith("sb_publishable_")) {
    throw new Error("Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
  }

  return { url, key };
}

// Unauthenticated health checks and public browsing only. Never use for personal data.
export function createPublicDbClient() {
  const { url, key } = supabaseConfig();
  return createClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
