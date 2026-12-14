"use server";
import { revalidatePath } from "next/cache";
import { admin, currentUser, isAdmin } from "@/lib/supabase/server";
import { isUuid } from "@/lib/http";

async function guard() {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) throw new Error("Not allowed");
}

/** Adds one slot, or the same slot every week for several weeks. Times are Malaysia time. */
export async function addSlots(form: FormData) {
  await guard();
  const target = String(form.get("target") || "");
  const [kind, ref] = target.split(":");
  const date = String(form.get("date") || "");
  const time = String(form.get("time") || "");
  const location = String(form.get("location") || "").trim().slice(0, 80);
  const duration = Math.max(30, Math.min(240, Number(form.get("duration")) || 60));
  const capacity = Math.max(1, Math.min(30, Number(form.get("capacity")) || 1));
  const weeks = Math.max(1, Math.min(12, Number(form.get("weeks")) || 1));
  if (!["private", "group"].includes(kind) || !ref || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !location) return;
  const first = new Date(`${date}T${time}:00+08:00`);
  const rows = Array.from({ length: weeks }, (_, i) => ({
    kind, coach_id: kind === "private" ? ref : null, class_id: kind === "group" ? ref : null,
    starts_at: new Date(first.getTime() + i * 7 * 86400_000).toISOString(),
    duration_min: duration, location, capacity: kind === "private" ? 1 : capacity,
  }));
  await admin().from("slots").insert(rows);
  revalidatePath("/admin");
}

export async function deleteSlot(form: FormData) {
  await guard();
  const id = form.get("id");
  if (!isUuid(id)) return;
  await admin().from("slots").delete().eq("id", id).eq("taken", 0);
  revalidatePath("/admin");
}

export async function setBooking(form: FormData) {
  await guard();
  const id = form.get("id");
  const action = String(form.get("action"));
  if (!isUuid(id)) return;
  const db = admin();
  if (action === "cancel") await db.rpc("release_booking", { p_booking: id });
  if (action === "attended") await db.from("bookings").update({ status: "attended" }).eq("id", id).eq("status", "booked");
  revalidatePath("/admin");
}
