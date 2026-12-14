import { admin } from "./supabase/server";
import { cleanCode, type Promo } from "./pricing";

/** An active, unexpired promo code, or null. */
export async function findPromo(raw: unknown): Promise<Promo | null> {
  const code = cleanCode(raw);
  if (!code) return null;
  const { data } = await admin().from("promos").select("code, percent, active, expires_on").eq("code", code).maybeSingle();
  if (!data?.active) return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
  if (data.expires_on && data.expires_on < today) return null;
  return { code: data.code, percent: Number(data.percent) };
}

/** True if this account already used this promo (paid, or a checkout started in the last 30 minutes). */
export async function promoUsed(userId: string, code: string) {
  const recent = new Date(Date.now() - 30 * 60_000).toISOString();
  const { data } = await admin().from("orders").select("id").eq("user_id", userId).eq("promo_code", code)
    .or(`status.in.(paid,partly_paid),and(status.eq.pending,created_at.gt."${recent}")`).limit(1);
  return !!data?.length;
}
