import { NextResponse, type NextRequest } from "next/server";
import { admin, currentUser } from "@/lib/supabase/server";
import { expireHolds } from "@/lib/orders";
import { players, privatePrice, quote, LEVELS } from "@/lib/pricing";
import { createBill } from "@/lib/toyyibpay";
import { fail, isUuid } from "@/lib/http";
import type { Selection, Coach, GroupClass } from "@/lib/types";

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user?.email) return fail("Please log in first.", 401);
  let s: Selection;
  try { s = await req.json(); } catch { return fail("Bad request."); }

  const fullName = String(s.fullName || "").trim().slice(0, 80);
  const phone = String(s.phone || "").replace(/[^0-9+]/g, "").slice(0, 16);
  if (fullName.length < 2 || phone.length < 9) return fail("Please enter your name and phone number.");
  if (!isUuid(s.slotId)) return fail("Please choose a time slot.");
  const sessions = s.sessions === 12 ? 12 : 1;
  const instalments = sessions === 12 && s.instalments === 2 ? 2 : 1;
  const rackets = Math.max(0, Math.min(4, Math.floor(Number(s.rackets) || 0)));

  const db = admin();
  await expireHolds();
  const { data: slot } = await db.from("slots").select("*").eq("id", s.slotId).single();
  if (!slot) return fail("That slot no longer exists.");

  let per = 0, nPlayers = 1, title = "", orderFields: Record<string, unknown> = {};
  if (s.kind === "private") {
    const { data: coach } = await db.from("coaches").select("*").eq("id", s.coachId ?? "").eq("active", true).single<Coach>();
    const type = s.sessionType;
    if (!coach || !type || !["personal", "pairing", "gp"].includes(type)) return fail("Please choose a coach and session type.");
    if (slot.kind !== "private" || slot.coach_id !== coach.id) return fail("That slot is not for this coach.");
    nPlayers = players(type, s.pax);
    per = privatePrice(coach, type, s.pax);
    title = `${coach.name} ${type === "personal" ? "1 to 1" : type === "pairing" ? "Pairing" : `Group ${nPlayers}`}`;
    orderFields = { kind: "private", session_type: type, pax: nPlayers, coach_id: coach.id };
  } else {
    const { data: cls } = await db.from("group_classes").select("*").eq("id", s.classId ?? "").eq("active", true).single<GroupClass>();
    if (!cls) return fail("Please choose a class.");
    if (slot.kind !== "group" || slot.class_id !== cls.id) return fail("That slot is not for this class.");
    const levels = cls.audience ? LEVELS[cls.audience] : [];
    if (levels.length && !levels.includes(s.level ?? "")) return fail("Please choose your level.");
    per = Number(cls.price);
    title = cls.name;
    orderFields = { kind: "group", class_id: cls.id, level: levels.length ? s.level : null };
  }
  const isTrial = s.kind === "group" && s.classId === "trial";
  const q = quote({ perSession: per, players: nPlayers, sessions: isTrial ? 1 : sessions, rackets, promo: s.promo, instalments });

  // A promo code can be used once per account (paid orders, or a checkout started in the last 30 minutes)
  if (q.promo) {
    const recent = new Date(Date.now() - 30 * 60_000).toISOString();
    const { data: used } = await db.from("orders").select("id").eq("user_id", user.id).not("promo_code", "is", null)
      .or(`status.in.(paid,partly_paid),and(status.eq.pending,created_at.gt."${recent}")`).limit(1);
    if (used?.length) return fail(`You have already used promo code ${q.promo}. It can be used once per account.`);
  }

  await db.from("profiles").upsert({ id: user.id, full_name: fullName, phone });

  const { data: order, error: oErr } = await db.from("orders").insert({
    user_id: user.id, ...orderFields, location: slot.location, sessions: isTrial ? 1 : sessions,
    price_per_session: q.per, rackets, promo_code: q.promo, subtotal: q.base + q.rackets, discount: q.discount,
    total: q.total, instalments: q.instalments, status: "pending",
  }).select().single();
  if (oErr || !order) return fail("Could not create your order. Please try again.", 500);

  const { data: booking } = await db.rpc("reserve_slot", { p_order: order.id, p_user: user.id, p_slot: slot.id, p_status: "held" });
  if (!booking) {
    await db.from("orders").update({ status: "cancelled" }).eq("id", order.id);
    return fail("Sorry, that slot was just taken. Please pick another time.", 409);
  }

  const { data: pay } = await db.from("payments").insert({
    order_id: order.id, user_id: user.id, instalment_no: 1, amount: q.first,
  }).select().single();

  try {
    const bill = await createBill({
      name: "Aero Tennis",
      description: `${title} ${order.sessions === 12 ? "12 sessions" : "1 session"}${q.instalments === 2 ? " instalment 1 of 2" : ""}`,
      amount: q.first, reference: pay!.id, payorName: fullName, payorEmail: user.email, payorPhone: phone,
    });
    await db.from("payments").update({ bill_code: bill.billCode }).eq("id", pay!.id);
    return NextResponse.json({ url: bill.url });
  } catch (e) {
    console.error(e);
    await db.rpc("release_booking", { p_booking: booking });
    await db.from("orders").update({ status: "cancelled" }).eq("id", order.id);
    await db.from("payments").update({ status: "failed" }).eq("id", pay!.id);
    return fail("Payment could not be started. Please try again or WhatsApp us.", 502);
  }
}
