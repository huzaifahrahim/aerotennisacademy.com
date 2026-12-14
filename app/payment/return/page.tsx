import Link from "next/link";
import { admin } from "@/lib/supabase/server";
import { billStatus } from "@/lib/toyyibpay";
import { markFailed, markPaid } from "@/lib/orders";
import { isUuid } from "@/lib/http";
import { rm } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment | Aero Tennis Academy" };

// ToyyibPay sends the customer back here. We confirm the result with ToyyibPay directly.
export default async function PaymentReturn({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  let state: "paid" | "failed" | "pending" | "unknown" = "unknown";
  let amount = 0;
  if (isUuid(sp.order_id) && sp.billcode) {
    const db = admin();
    const { data: pay } = await db.from("payments").select("*").eq("id", sp.order_id).eq("bill_code", sp.billcode).maybeSingle();
    if (pay) {
      amount = Number(pay.amount);
      if (pay.status === "paid") state = "paid";
      else {
        const r = await billStatus(pay.bill_code).catch(() => ({ status: "pending" as const, refno: undefined }));
        if (r.status === "paid") { await markPaid(pay.id, r.refno); state = "paid"; }
        else if (r.status === "failed" || sp.status_id === "3") { await markFailed(pay.id); state = "failed"; }
        else state = "pending";
      }
    }
  }
  return (
    <main className="band page"><div className="wrap narrow" style={{ textAlign: "center" }}>
      {state === "paid" && <>
        <div className="ok" style={{ margin: "0 auto 14px" }}>✓</div>
        <h2>Payment received</h2>
        <p className="mute" style={{ marginInline: "auto" }}>Thank you. {rm(amount)} has been paid and your session is confirmed. See your bookings and remaining sessions in your account.</p>
      </>}
      {state === "pending" && <>
        <h2>Payment is processing</h2>
        <p className="mute" style={{ marginInline: "auto" }}>Your bank has not confirmed the payment yet. This page and your account will update once it does.</p>
      </>}
      {state === "failed" && <>
        <h2>Payment not completed</h2>
        <p className="mute" style={{ marginInline: "auto" }}>No money was taken. Your slot has been released, so please book again.</p>
      </>}
      {state === "unknown" && <>
        <h2>We could not find that payment</h2>
        <p className="mute" style={{ marginInline: "auto" }}>Check your account, or WhatsApp us with your ToyyibPay receipt.</p>
      </>}
      <div className="row" style={{ justifyContent: "center", marginTop: 20 }}>
        <Link className="btn" href="/account">Go to my account</Link>
        {state === "failed" && <Link className="btn alt" href="/book">Book again</Link>}
      </div>
    </div></main>
  );
}
