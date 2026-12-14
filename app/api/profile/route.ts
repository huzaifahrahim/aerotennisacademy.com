import { NextResponse, type NextRequest } from "next/server";
import { admin, currentUser } from "@/lib/supabase/server";
import { fail } from "@/lib/http";

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return fail("Please log in first.", 401);
  const b = await req.json().catch(() => ({}));
  const full_name = String(b.fullName || "").trim().slice(0, 80);
  const phone = String(b.phone || "").replace(/[^0-9+]/g, "").slice(0, 16);
  await admin().from("profiles").upsert({ id: user.id, full_name, phone });
  return NextResponse.json({ ok: true });
}
