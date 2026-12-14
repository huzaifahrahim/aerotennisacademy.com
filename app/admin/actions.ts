"use server";
import { revalidatePath } from "next/cache";
import { admin, currentUser, isAdmin } from "@/lib/supabase/server";
import { isUuid } from "@/lib/http";

async function guard() {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) throw new Error("Not allowed");
}

/**
 * Adds slots in Malaysia time. With an end time, the window is split into back-to-back
 * slots of the chosen length (e.g. 7:00 to 10:00 at 60 min gives 7, 8 and 9 o'clock).
 * Repeat weekly copies the whole day's set for several weeks.
 */
export async function addSlots(form: FormData) {
  await guard();
  const target = String(form.get("target") || "");
  const [kind, ref] = target.split(":");
  const date = String(form.get("date") || "");
  const time = String(form.get("time") || "");
  const end = String(form.get("end") || "");
  const groupCoach = String(form.get("groupCoach") || "");
  const location = String(form.get("location") || "").trim().slice(0, 80);
  let duration = Math.max(30, Math.min(240, Number(form.get("duration")) || 60));
  const capacity = Math.max(1, Math.min(30, Number(form.get("capacity")) || 1));
  const weeks = Math.max(1, Math.min(12, Number(form.get("weeks")) || 1));
  if (!["private", "group"].includes(kind) || !ref || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !location) return;
  if (kind === "group") {
    // Group classes always use their own length (outdoor/indoor 120 min, kids/trial 60 min).
    const { data: cls } = await admin().from("group_classes").select("duration_min").eq("id", ref).maybeSingle();
    if (cls?.duration_min) duration = cls.duration_min;
  }
  const first = new Date(`${date}T${time}:00+08:00`).getTime();
  const step = duration * 60_000;
  let count = 1;
  if (/^\d{2}:\d{2}$/.test(end)) {
    const last = new Date(`${date}T${end}:00+08:00`).getTime();
    count = Math.max(1, Math.min(24, Math.floor((last - first) / step)));
  }
  const rows = [];
  for (let w = 0; w < weeks; w++) {
    for (let n = 0; n < count; n++) {
      rows.push({
        kind, coach_id: kind === "private" ? ref : groupCoach || null, class_id: kind === "group" ? ref : null,
        starts_at: new Date(first + w * 7 * 86400_000 + n * step).toISOString(),
        duration_min: duration, location, capacity: kind === "private" ? 1 : capacity,
      });
    }
  }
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

/** Assigns (or clears) the coach running a group slot, so it shows in that coach's portal. */
export async function setSlotCoach(form: FormData) {
  await guard();
  const id = form.get("id");
  const coach = String(form.get("coach") || "");
  if (!isUuid(id)) return;
  await admin().from("slots").update({ coach_id: coach || null }).eq("id", id).eq("kind", "group");
  revalidatePath("/admin");
}

/** Owner/admin: give a login the admin portal and/or link it to a coach. */
export async function setRoles(form: FormData) {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) throw new Error("Not allowed");
  const id = form.get("id");
  if (!isUuid(id)) return;
  const coach = String(form.get("coach") || "");
  // You cannot remove your own admin access by accident
  const makeAdmin = id === user.id ? true : form.get("admin") === "on";
  await admin().from("profiles").update({ is_admin: makeAdmin, coach_id: coach || null }).eq("id", id);
  revalidatePath(`/admin/students/${id}`);
  revalidatePath("/admin/students");
}

/** Owner/admin: set a new password for a student (e.g. when they forget it), then tell them on WhatsApp. */
export async function setPassword(form: FormData) {
  await guard();
  const id = form.get("id");
  const password = String(form.get("password") || "");
  if (!isUuid(id) || password.length < 8) return;
  await admin().auth.admin.updateUserById(id, { password });
  revalidatePath(`/admin/students/${id}`);
}
