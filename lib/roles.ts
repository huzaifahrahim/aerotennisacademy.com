import { admin } from "./supabase/server";

export type Roles = { admin: boolean; coachId: string | null };

/** What this login may open: admin portal, coach portal (own coach id), and always their own student portal. */
export async function roles(userId: string): Promise<Roles> {
  const db = admin();
  const { data, error } = await db.from("profiles").select("is_admin, coach_id").eq("id", userId).maybeSingle();
  if (error) {
    // coach_id column not added yet (supabase/migrations/002_roles.sql not run): keep admin working
    const { data: p } = await db.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
    return { admin: !!p?.is_admin, coachId: null };
  }
  return { admin: !!data?.is_admin, coachId: data?.coach_id ?? null };
}
