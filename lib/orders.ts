import { admin } from "./supabase/server";

const HOLD_MINUTES = 30;

/** Releases seats held for checkouts that were never paid. */
export async function expireHolds() {
  const db = admin();
  const cutoff = new Date(Date.now() - HOLD_MINUTES * 60_000).toISOString();
  const { data } = await db.from("bookings").select("id, order_id, orders!inner(status)")
    .eq("status", "held").lt("created_at", cutoff).eq("orders.status", "pending");
  for (const b of data ?? []) await db.rpc("release_booking", { p_booking: b.id });
}

/** How many sessions the customer may book on this order right now. */
export function allowedSessions(order: { sessions: number; status: string; instalments: number }) {
  if (order.status === "paid") return order.sessions;
  if (order.status === "partly_paid") return order.instalments === 2 ? Math.ceil(order.sessions / 2) : 0;
  return 0;
}

/** Marks a payment paid (safe to call twice) and updates its order and held bookings. */
export async function markPaid(paymentId: string, refno?: string) {
  const db = admin();
  const { data: pay } = await db.from("payments").select("*").eq("id", paymentId).single();
  if (!pay) return null;
  if (pay.status !== "paid") {
    await db.from("payments").update({ status: "paid", refno: refno ?? pay.refno, paid_at: new Date().toISOString() }).eq("id", paymentId);
  }
  const { data: order } = await db.from("orders").select("*").eq("id", pay.order_id).single();
  if (!order) return null;
  const { data: paid } = await db.from("payments").select("id").eq("order_id", order.id).eq("status", "paid");
  const status = (paid?.length ?? 0) >= order.instalments ? "paid" : "partly_paid";
  if (order.status !== status) await db.from("orders").update({ status }).eq("id", order.id);
  await db.from("bookings").update({ status: "booked" }).eq("order_id", order.id).eq("status", "held");
  return { order: { ...order, status }, payment: pay };
}

/** Marks a payment failed. A failed first payment cancels the order and frees its seat. */
export async function markFailed(paymentId: string) {
  const db = admin();
  const { data: pay } = await db.from("payments").select("*").eq("id", paymentId).single();
  if (!pay || pay.status === "paid") return;
  await db.from("payments").update({ status: "failed" }).eq("id", paymentId);
  if (pay.instalment_no === 1) {
    const { data: held } = await db.from("bookings").select("id").eq("order_id", pay.order_id).eq("status", "held");
    for (const b of held ?? []) await db.rpc("release_booking", { p_booking: b.id });
    await db.from("orders").update({ status: "cancelled" }).eq("id", pay.order_id).eq("status", "pending");
  }
}
