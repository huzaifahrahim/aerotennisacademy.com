import { NextResponse, type NextRequest } from "next/server";
import { admin } from "@/lib/supabase/server";
import { adminUser } from "@/lib/adminAuth";
import { expireHolds } from "@/lib/orders";
import { fail, isUuid } from "@/lib/http";

// Admin books a session from a student's package (for students who do not use the website)
export async function POST(req: NextRequest) {
  if (!(await adminUser())) return fail("Not allowed.", 403);
  const { orderId, slotId } = await req.json().catch(() => ({}));
  if (!isUuid(orderId) || !isUuid(slotId)) return fail("Bad request.");
  const db = admin();
  await expireHolds();
  const { data: order } = await db.from("orders").select("*").eq("id", orderId).single();
  if (!order || order.status === "cancelled") return fail("Package not found.", 404);
  const { data: used } = await db.from("bookings").select("id").eq("order_id", order.id).neq("status", "cancelled");
  if ((used?.length ?? 0) >= order.sessions) return fail("No sessions left on this package.");
  const { data: slot } = await db.from("slots").select("*").eq("id", slotId).single();
  const matches = slot && (order.kind === "private" ? slot.kind === "private" && slot.coach_id === order.coach_id
    : slot.kind === "group" && slot.class_id === order.class_id);
  if (!matches) return fail("That slot does not belong to this package.");
  const { data: booking } = await db.rpc("reserve_slot", { p_order: order.id, p_user: order.user_id, p_slot: slotId, p_status: "booked" });
  if (!booking) return fail("Sorry, that slot is full.", 409);
  return NextResponse.json({ ok: true });
}
