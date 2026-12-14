"use server";
import { revalidatePath } from "next/cache";
import { admin, currentUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/http";
import { roles } from "@/lib/roles";
import { cleanCode, LEVELS } from "@/lib/pricing";
import { recordManualPayment } from "@/lib/money";

async function guard() {
  const user = await currentUser();
  const r = user ? await roles(user.id) : null;
  if (!user || !r?.admin) throw new Error("Not allowed");
  return { user, r };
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
  const lvl = String(form.get("level") || "");
  const level = [...LEVELS.adult, ...LEVELS.kids].includes(lvl) ? lvl : null;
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
        ...(kind === "group" && level ? { level } : {}),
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
  const { user, r } = await guard();
  const id = form.get("id");
  if (!isUuid(id)) return;
  const coach = String(form.get("coach") || "");
  const patch: Record<string, unknown> = { coach_id: coach || null };
  // Only the owner gives or removes admin access, and never their own
  if (r.owner && id !== user.id) patch.is_admin = form.get("admin") === "on";
  await admin().from("profiles").update(patch).eq("id", id);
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

/** Admin: record a cash or bank transfer payment for the next unpaid instalment. */
export async function markOrderPaid(form: FormData) {
  await guard();
  const id = form.get("id");
  const method = form.get("method") === "cash" ? "cash" : "transfer";
  if (!isUuid(id)) return;
  await recordManualPayment(id, method);
  revalidatePath("/admin/followup");
  revalidatePath("/owner");
}

/** Admin: cancel an unpaid order and free its seats. */
export async function cancelOrder(form: FormData) {
  await guard();
  const id = form.get("id");
  if (!isUuid(id)) return;
  const db = admin();
  const { data: order } = await db.from("orders").select("status").eq("id", id).single();
  if (!order || order.status !== "pending") return;
  const { data: bs } = await db.from("bookings").select("id").eq("order_id", id).neq("status", "cancelled");
  for (const b of bs ?? []) await db.rpc("release_booking", { p_booking: b.id });
  await db.from("orders").update({ status: "cancelled" }).eq("id", id);
  revalidatePath("/admin/followup");
}

/** Admin: create or update a promo code. */
export async function savePromo(form: FormData) {
  await guard();
  const code = cleanCode(form.get("code"));
  const percent = Math.round(Number(form.get("percent")) * 100) / 100;
  if (!code || !(percent > 0 && percent <= 100)) return;
  const expires = String(form.get("expires") || "");
  await admin().from("promos").upsert({
    code, percent, active: true, note: String(form.get("note") || "").slice(0, 120) || null,
    expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : null,
  });
  revalidatePath("/admin/promos");
}

export async function togglePromo(form: FormData) {
  await guard();
  const code = cleanCode(form.get("code"));
  await admin().from("promos").update({ active: form.get("active") === "1" }).eq("code", code);
  revalidatePath("/admin/promos");
}

export async function deletePromo(form: FormData) {
  await guard();
  await admin().from("promos").delete().eq("code", cleanCode(form.get("code")));
  revalidatePath("/admin/promos");
}

/** Admin: add or edit a Learn lesson. */
export async function saveLesson(form: FormData) {
  await guard();
  const id = form.get("id");
  const str = (k: string, max = 200) => String(form.get(k) || "").trim().slice(0, max) || null;
  const title = str("title", 120);
  if (!title) return;
  const row = {
    title, category: str("category", 40) ?? "Technique", level: str("level", 40), summary: str("summary", 300),
    body: str("body", 20000), video_url: str("video_url", 400), members_only: form.get("members_only") === "on",
    published: form.get("published") === "on", sort: Number(form.get("sort")) || 0,
    ...(form.get("file_path") ? { file_path: str("file_path", 300), file_name: str("file_name", 120) } : {}),
  };
  const db = admin();
  if (isUuid(id)) await db.from("lessons").update(row).eq("id", id);
  else await db.from("lessons").insert(row);
  revalidatePath("/admin/learn");
  revalidatePath("/learn");
}

export async function deleteLesson(form: FormData) {
  await guard();
  const id = form.get("id");
  if (!isUuid(id)) return;
  const db = admin();
  const { data } = await db.from("lessons").select("file_path").eq("id", id).maybeSingle();
  if (data?.file_path) await db.storage.from("learn").remove([data.file_path]);
  await db.from("lessons").delete().eq("id", id);
  revalidatePath("/admin/learn");
  revalidatePath("/learn");
}
