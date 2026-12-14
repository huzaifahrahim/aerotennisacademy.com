import { admin } from "./supabase/server";
import { markPaid } from "./orders";
import { round2 } from "./pricing";

/** Amount paid and still owed on each order. */
export async function balances(orderIds: string[]) {
  const out = new Map<string, { paid: number; due: number }>();
  if (!orderIds.length) return out;
  const db = admin();
  const [{ data: orders }, { data: pays }] = await Promise.all([
    db.from("orders").select("id, total").in("id", orderIds),
    db.from("payments").select("order_id, amount, status").in("order_id", orderIds).eq("status", "paid"),
  ]);
  for (const o of orders ?? []) {
    const paid = round2((pays ?? []).filter((p) => p.order_id === o.id).reduce((a, p) => a + Number(p.amount), 0));
    out.set(o.id, { paid, due: round2(Math.max(0, Number(o.total) - paid)) });
  }
  return out;
}

/** Records the next unpaid instalment of an order as paid by cash or bank transfer. */
export async function recordManualPayment(orderId: string, method: "cash" | "transfer") {
  const db = admin();
  const { data: order } = await db.from("orders").select("*").eq("id", orderId).single();
  if (!order || order.status === "paid" || order.status === "cancelled") return;
  const { data: pays } = await db.from("payments").select("*").eq("order_id", orderId).order("instalment_no");
  const paid = (pays ?? []).filter((p) => p.status === "paid");
  const paidSum = paid.reduce((a, p) => a + Number(p.amount), 0);
  let pay = (pays ?? []).find((p) => p.status !== "paid");
  if (!pay) {
    const no = paid.length + 1;
    const amount = order.instalments === 2 && no === 1 ? Math.ceil((Number(order.total) / 2) * 100) / 100 : round2(Number(order.total) - paidSum);
    const { data } = await db.from("payments").insert({ order_id: orderId, user_id: order.user_id, instalment_no: no, amount, method }).select().single();
    pay = data;
  }
  if (!pay) return;
  await db.from("payments").update({ method }).eq("id", pay.id);
  await markPaid(pay.id, method === "cash" ? "CASH" : "TRANSFER");
}

/** Malaysian phone to wa.me number. */
export const waNumber = (phone?: string | null) => {
  const d = (phone ?? "").replace(/[^0-9]/g, "");
  return d.startsWith("60") ? d : d.startsWith("0") ? "6" + d : d ? "60" + d : "";
};
export const waLink = (phone: string | null | undefined, text: string) => {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : "";
};
