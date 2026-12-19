import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Uses the anon role. User-specific queries will need a verified user session.
export function createPublicDbClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith("sb_publishable_")) {
    throw new Error("Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
  }

  return createClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
