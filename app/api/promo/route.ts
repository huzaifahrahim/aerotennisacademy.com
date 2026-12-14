import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { findPromo, promoUsed } from "@/lib/promos";

export const dynamic = "force-dynamic";

// Checks a promo code for the booking form
export async function GET(req: NextRequest) {
  const promo = await findPromo(req.nextUrl.searchParams.get("code"));
  if (!promo) return NextResponse.json({ ok: false, error: "Code not valid" });
  const user = await currentUser();
  if (user && (await promoUsed(user.id, promo.code))) return NextResponse.json({ ok: false, error: "You have already used this code" });
  return NextResponse.json({ ok: true, promo });
}
