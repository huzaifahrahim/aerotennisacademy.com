import { createHash } from "crypto";

const base = () => (process.env.TOYYIBPAY_SANDBOX === "true" ? "https://dev.toyyibpay.com" : "https://toyyibpay.com");

/** Creates a ToyyibPay bill and returns its payment page URL. Amount in RM. */
export async function createBill(input: {
  name: string; description: string; amount: number; reference: string;
  payorName: string; payorEmail: string; payorPhone: string;
}) {
  const site = process.env.NEXT_PUBLIC_SITE_URL!.replace(/\/$/, "");
  const clean = (s: string, max: number) => s.replace(/[^A-Za-z0-9 _]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  const body = new URLSearchParams({
    userSecretKey: process.env.TOYYIBPAY_SECRET_KEY!,
    categoryCode: process.env.TOYYIBPAY_CATEGORY_CODE!,
    billName: clean(input.name, 30),
    billDescription: clean(input.description, 100),
    billPriceSetting: "1",
    billPayorInfo: "1",
    billAmount: String(Math.round(input.amount * 100)),
    billReturnUrl: `${site}/payment/return`,
    billCallbackUrl: `${site}/api/toyyibpay/callback`,
    billExternalReferenceNo: input.reference,
    billTo: input.payorName.slice(0, 60),
    billEmail: input.payorEmail,
    billPhone: input.payorPhone.replace(/[^0-9+]/g, ""),
    billPaymentChannel: "2",
    billExpiryDays: "1",
  });
  const res = await fetch(`${base()}/index.php/api/createBill`, { method: "POST", body });
  const text = await res.text();
  let code: string | undefined;
  try { code = JSON.parse(text)?.[0]?.BillCode; } catch { /* plain-text error */ }
  if (!code) throw new Error(`ToyyibPay createBill failed: ${text.slice(0, 200)}`);
  return { billCode: code, url: `${base()}/${code}` };
}

/** Returns "paid", "failed" or "pending" for a bill, asking ToyyibPay directly. */
export async function billStatus(billCode: string): Promise<{ status: "paid" | "failed" | "pending"; refno?: string }> {
  const body = new URLSearchParams({ billCode, userSecretKey: process.env.TOYYIBPAY_SECRET_KEY! });
  const res = await fetch(`${base()}/index.php/api/getBillTransactions`, { method: "POST", body, cache: "no-store" });
  let list: { billpaymentStatus?: string; billpaymentInvoiceNo?: string }[] = [];
  try { list = await res.json(); } catch { return { status: "pending" }; }
  if (!Array.isArray(list) || !list.length) return { status: "pending" };
  const ok = list.find((t) => t.billpaymentStatus === "1");
  if (ok) return { status: "paid", refno: ok.billpaymentInvoiceNo };
  if (list.every((t) => t.billpaymentStatus === "3")) return { status: "failed" };
  return { status: "pending" };
}

/** ToyyibPay callback hash: md5(secret + status + order_id + refno + "ok"). */
export function validCallbackHash(p: { status: string; order_id: string; refno: string; hash: string }) {
  const expected = createHash("md5")
    .update(`${process.env.TOYYIBPAY_SECRET_KEY}${p.status}${p.order_id}${p.refno}ok`)
    .digest("hex");
  return expected === (p.hash || "").toLowerCase();
}
