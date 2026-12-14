import { type NextRequest } from "next/server";
import { admin } from "@/lib/supabase/server";
import { markFailed, markPaid } from "@/lib/orders";
import { validCallbackHash } from "@/lib/toyyibpay";
import { isUuid } from "@/lib/http";

// ToyyibPay posts here after each payment attempt
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const p = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const status = p.status ?? p.status_id ?? "";
  if (!validCallbackHash({ status, order_id: p.order_id ?? "", refno: p.refno ?? "", hash: p.hash ?? "" })) {
    return new Response("invalid hash", { status: 400 });
  }
  if (!isUuid(p.order_id)) return new Response("unknown order", { status: 400 });
  const { data: pay } = await admin().from("payments").select("id, bill_code").eq("id", p.order_id).single();
  if (!pay || (p.billcode && pay.bill_code && p.billcode !== pay.bill_code)) return new Response("unknown bill", { status: 400 });
  if (status === "1") await markPaid(pay.id, p.refno);
  else if (status === "3") await markFailed(pay.id);
  return new Response("OK");
}
