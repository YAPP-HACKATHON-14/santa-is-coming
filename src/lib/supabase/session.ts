import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isLocalPodPreview } from "@/lib/local-preview";
import type { Database } from "./database.types";
import { supabaseConfig } from "./server";

const cookieName = "wimo-session";

function isSessionCookie(name: string) {
  return name === cookieName || name.startsWith(cookieName + ".");
}

// A hint for routing only. Never authorize a request based on cookie presence.
export async function hasSessionCookie() {
  return (await cookies()).getAll().some(({ name }) => isSessionCookie(name));
}

// Called only in route handlers, where both sign-in and refresh can set cookies.
export async function profileSession(createIfMissing: boolean) {
  // Read-only preview must never create or use a real account, even with a saved cookie.
  if (await isLocalPodPreview()) return { failure: 503 } as const;
  const existing = await hasSessionCookie();
  if (!existing && !createIfMissing) return { failure: 401 } as const;

  const { url, key } = supabaseConfig();
  const jar = await cookies();
  const db = createServerClient<Database>(url, key, {
    cookieOptions: {
      name: cookieName,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (changes) => {
        for (const { name, value, options } of changes) jar.set(name, value, options);
      },
    },
  });

  const { data, error } = existing
    ? await db.auth.getUser()
    : await db.auth.signInAnonymously();

  if (error || !data.user) {
    if (error?.status === 429) return { failure: 429 } as const;
    if (existing && (!error || [400, 401, 403].includes(error.status ?? 0))) {
      // Don't silently create another account on an invalid session.
      for (const { name } of jar.getAll()) {
        if (isSessionCookie(name)) jar.delete(name);
      }
      return { failure: 401 } as const;
    }
    return { failure: 503 } as const;
  }
  return { db, userId: data.user.id };
}
