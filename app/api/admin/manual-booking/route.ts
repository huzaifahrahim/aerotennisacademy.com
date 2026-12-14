import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "crypto";
import { admin } from "@/lib/supabase/server";
import { adminUser } from "@/lib/adminAuth";
import { expireHolds } from "@/lib/orders";
import { recordManualPayment } from "@/lib/money";
import { findPromo } from "@/lib/promos";
import { LEVELS, players, privatePrice, quote } from "@/lib/pricing";
import { fail, isUuid } from "@/lib/http";
import type { Coach, GroupClass } from "@/lib/types";

type Body = {
  studentId?: string; fullName?: string; phone?: string; email?: string;
  kind?: "private" | "group"; sessionType?: "personal" | "pairing" | "gp"; pax?: number; coachId?: string;
  classId?: string; level?: string; slotId?: string; sessions?: number; instalments?: number; rackets?: number;
  promo?: string; payment?: "cash" | "transfer" | "unpaid";
};

/**
 * Admin books for a student who does not use the website (walk-in, WhatsApp).
 * Creates the student if new, the order, the first session (optional) and records cash/transfer payment.
 */
export async function POST(req: NextRequest) {
  if (!(await adminUser())) return fail("Not allowed.", 403);
  let b: Body;
  try { b = await req.json(); } catch { return fail("Bad request."); }
  const db = admin();

  // 1. Student
  let userId = isUuid(b.studentId) ? b.studentId : "";
  if (!userId) {
    const fullName = String(b.fullName || "").trim().slice(0, 80);
    const phone = String(b.phone || "").replace(/[^0-9+]/g, "").slice(0, 16);
    if (fullName.length < 2 || phone.length < 9) return fail("Enter the student's name and phone number.");
    const given = String(b.email || "").trim().toLowerCase();
    if (given && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(given)) return fail("That email does not look right.");
    // Students without email get a placeholder login; they can be given a real one later
    const email = given || `${phone.replace(/\D/g, "")}.${randomBytes(3).toString("hex")}@walkin.aerotennisacademy.com`;
    const { data, error } = await db.auth.admin.createUser({
      email, password: randomBytes(18).toString("base64url"), email_confirm: true, user_metadata: { full_name: fullName },
    });
    if (error || !data.user) return fail(/already|registered|exists/i.test(error?.message ?? "") ? "This email already has an account. Pick the student from the list instead." : "Could not create the student.");
    userId = data.user.id;
    await db.from("profiles").upsert({ id: userId, full_name: fullName, phone });
  }

  // 2. What they are buying
  const isTrial = b.kind === "group" && b.classId === "trial";
  const sessions = isTrial ? 1 : b.sessions === 12 ? 12 : 1;
  const instalments = sessions === 12 && b.instalments === 2 ? 2 : 1;
  const rackets = Math.max(0, Math.min(4, Math.floor(Number(b.rackets) || 0)));
  let per = 0, nPlayers = 1, fields: Record<string, unknown> = {};
  if (b.kind === "private") {
    const { data: coach } = await db.from("coaches").select("*").eq("id", b.coachId ?? "").single<Coach>();
    const type = b.sessionType;
    if (!coach || !type || !["personal", "pairing", "gp"].includes(type)) return fail("Choose the coach and session type.");
    nPlayers = players(type, b.pax);
    per = privatePrice(coach, type, b.pax);
    fields = { kind: "private", session_type: type, pax: nPlayers, coach_id: coach.id };
  } else if (b.kind === "group") {
    const { data: cls } = await db.from("group_classes").select("*").eq("id", b.classId ?? "").single<GroupClass>();
    if (!cls) return fail("Choose the class.");
    const levels = cls.audience ? LEVELS[cls.audience] : [];
    if (levels.length && !levels.includes(b.level ?? "")) return fail("Choose the level.");
    per = Number(cls.price);
    fields = { kind: "group", class_id: cls.id, level: levels.length ? b.level : null };
  } else return fail("Choose private or group.");

  // 3. Optional first slot
  await expireHolds();
  let slot: { id: string; kind: string; coach_id: string | null; class_id: string | null; location: string; level: string | null } | null = null;
  if (b.slotId) {
    if (!isUuid(b.slotId)) return fail("Bad slot.");
    const { data } = await db.from("slots").select("*").eq("id", b.slotId).single();
    const ok = data && (b.kind === "private" ? data.kind === "private" && data.coach_id === fields.coach_id : data.kind === "group" && data.class_id === fields.class_id);
    if (!ok) return fail("That slot does not match the session chosen.");
    slot = data;
  }

  const promo = b.promo ? await findPromo(b.promo) : null;
  if (b.promo && !promo) return fail("That promo code is not valid.");
  const q = quote({ perSession: per, players: nPlayers, sessions: sessions as 1 | 12, rackets, promo, instalments: instalments as 1 | 2 });

  const { data: order, error } = await db.from("orders").insert({
    user_id: userId, ...fields, location: slot?.location ?? null, sessions, price_per_session: q.per, rackets,
    promo_code: q.promo, subtotal: q.base + q.rackets, discount: q.discount, total: q.total, instalments: q.instalments, status: "pending",
  }).select().single();
  if (error || !order) return fail("Could not save the order.", 500);

  if (slot) {
    const { data: booking } = await db.rpc("reserve_slot", { p_order: order.id, p_user: userId, p_slot: slot.id, p_status: "booked" });
    if (!booking) {
      await db.from("orders").update({ status: "cancelled" }).eq("id", order.id);
      return fail("That slot is full. Pick another time.", 409);
    }
  }
  if (b.payment === "cash" || b.payment === "transfer") await recordManualPayment(order.id, b.payment);
  return NextResponse.json({ ok: true, userId, orderId: order.id, total: q.total, first: q.first });
}
