import { NextResponse, type NextRequest } from "next/server";
import { admin, currentUser } from "@/lib/supabase/server";
import { createBill } from "@/lib/toyyibpay";
import { fail, isUuid } from "@/lib/http";

// Starts payment of the second instalment of a 12-session package
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user?.email) return fail("Please log in first.", 401);
  const { orderId } = await req.json().catch(() => ({}));
  if (!isUuid(orderId)) return fail("Bad request.");
  const db = admin();
  const { data: order } = await db.from("orders").select("*").eq("id", orderId).eq("user_id", user.id).single();
  if (!order || order.instalments !== 2 || order.status !== "partly_paid") return fail("Nothing left to pay on this package.");
  const { data: first } = await db.from("payments").select("amount").eq("order_id", order.id).eq("instalment_no", 1).single();
  const amount = Math.round((Number(order.total) - Number(first?.amount ?? 0)) * 100) / 100;
  const { data: profile } = await db.from("profiles").select("full_name, phone").eq("id", user.id).single();

  const { data: existing } = await db.from("payments").select("*").eq("order_id", order.id).eq("instalment_no", 2).maybeSingle();
  const pay = existing ?? (await db.from("payments").insert({ order_id: order.id, user_id: user.id, instalment_no: 2, amount }).select().single()).data;
  if (!pay || pay.status === "paid") return fail("This instalment is already paid.");
  try {
    const bill = await createBill({
      name: "Aero Tennis", description: "12 sessions instalment 2 of 2", amount, reference: pay.id,
      payorName: profile?.full_name || user.email, payorEmail: user.email, payorPhone: profile?.phone || "",
    });
    await db.from("payments").update({ bill_code: bill.billCode, status: "pending" }).eq("id", pay.id);
    return NextResponse.json({ url: bill.url });
  } catch (e) {
    console.error(e);
    return fail("Payment could not be started. Please try again.", 502);
  }
}
