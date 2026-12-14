"use server";
import { revalidatePath } from "next/cache";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { isUuid } from "@/lib/http";

/** A coach marks a student attended on one of their own slots (admins on any slot). */
export async function markAttended(form: FormData) {
  const user = await currentUser();
  if (!user) return;
  const id = form.get("id");
  if (!isUuid(id)) return;
  const r = await roles(user.id);
  const db = admin();
  const { data: b } = await db.from("bookings").select("id, status, slots(coach_id)").eq("id", id).maybeSingle();
  const slotCoach = (b?.slots as unknown as { coach_id: string | null } | null)?.coach_id;
  if (!b || b.status !== "booked" || !(r.admin || (r.coachId && slotCoach === r.coachId))) return;
  await db.from("bookings").update({ status: "attended" }).eq("id", id).eq("status", "booked");
  revalidatePath("/coach");
}
