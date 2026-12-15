import { cache } from "react";
import { admin } from "./supabase/server";

export type Roles = { owner: boolean; admin: boolean; coachId: string | null };

/**
 * What this login may open. Every login has its own student portal.
 * coach: own schedule only. admin: slots, follow-ups, promos, students. owner: all of that plus the owner dashboard.
 */
export const roles = cache(async (userId: string): Promise<Roles> => {
  const db = admin();
  const { data, error } = await db.from("profiles").select("is_admin, is_owner, coach_id").eq("id", userId).maybeSingle();
  if (error) {
    // Database update (supabase/migrations/002_roles.sql) not run yet: keep admin working
    const { data: p } = await db.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
    return { owner: !!p?.is_admin, admin: !!p?.is_admin, coachId: null };
  }
  const owner = !!data?.is_owner;
  return { owner, admin: owner || !!data?.is_admin, coachId: data?.coach_id ?? null };
});
