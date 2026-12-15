import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";

// Accepts the project URL with or without a trailing /rest/v1 path
export const supabaseUrl = () => (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
const url = supabaseUrl;
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Supabase client acting as the signed-in visitor (respects row level security). */
export async function createClient() {
  const store = await cookies();
  return createServerClient(url(), anon(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the middleware refreshes the session instead.
        }
      },
    },
  });
}

/** Supabase client with the secret key. Server only: bypasses row level security. */
export function admin() {
  return createPlainClient(url(), process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type SessionUser = { id: string; email: string | undefined };

/**
 * The signed-in visitor. Checks the login token locally (no trip to Supabase when the project uses signing keys)
 * and is shared between the layout and the page in one request.
 */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  return c?.sub ? { id: c.sub, email: typeof c.email === "string" ? c.email : undefined } : null;
});

export async function isAdmin(userId: string) {
  const { data } = await admin().from("profiles").select("is_admin").eq("id", userId).single();
  return !!data?.is_admin;
}
