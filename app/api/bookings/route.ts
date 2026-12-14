import { NextResponse, type NextRequest } from "next/server";
import { admin, currentUser } from "@/lib/supabase/server";
import { allowedSessions, expireHolds } from "@/lib/orders";
import { fail, isUuid } from "@/lib/http";

// Book another session from a package the customer already paid for
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return fail("Please log in first.", 401);
  const { orderId, slotId } = await req.json().catch(() => ({}));
  if (!isUuid(orderId) || !isUuid(slotId)) return fail("Bad request.");
  const db = admin();
  await expireHolds();
  const { data: order } = await db.from("orders").select("*").eq("id", orderId).eq("user_id", user.id).single();
  if (!order) return fail("Package not found.", 404);
  const { data: used } = await db.from("bookings").select("id").eq("order_id", order.id).neq("status", "cancelled");
  const allowed = allowedSessions(order);
  if ((used?.length ?? 0) >= allowed) {
    return fail(order.status === "partly_paid" ? "Pay the second instalment to book the rest of your package." : "No sessions left on this package.");
  }
  const { data: slot } = await db.from("slots").select("*").eq("id", slotId).single();
  const matches = slot && (order.kind === "private" ? slot.kind === "private" && slot.coach_id === order.coach_id
    : slot.kind === "group" && slot.class_id === order.class_id);
  if (!matches) return fail("That slot does not belong to this package.");
  const { data: booking } = await db.rpc("reserve_slot", { p_order: order.id, p_user: user.id, p_slot: slotId, p_status: "booked" });
  if (!booking) return fail("Sorry, that slot is full. Please pick another time.", 409);
  return NextResponse.json({ ok: true });
}

// Cancel a booked session at least 24 hours ahead; the session goes back to the package
export async function DELETE(req: NextRequest) {
  const user = await currentUser();
  if (!user) return fail("Please log in first.", 401);
  const { bookingId } = await req.json().catch(() => ({}));
  if (!isUuid(bookingId)) return fail("Bad request.");
  const db = admin();
  const { data: b } = await db.from("bookings").select("id, status, slots(starts_at)").eq("id", bookingId).eq("user_id", user.id).single();
  const startsAt = (b?.slots as unknown as { starts_at: string } | null)?.starts_at;
  if (!b || b.status !== "booked" || !startsAt) return fail("Booking not found.", 404);
  if (new Date(startsAt).getTime() - Date.now() < 24 * 3600_000) return fail("Sessions can only be cancelled 24 hours ahead. Please WhatsApp us.");
  await db.rpc("release_booking", { p_booking: b.id });
  return NextResponse.json({ ok: true });
}
