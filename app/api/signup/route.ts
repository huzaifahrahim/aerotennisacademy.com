import { NextResponse, type NextRequest } from "next/server";
import { admin } from "@/lib/supabase/server";
import { fail } from "@/lib/http";

/**
 * Creates a customer account with email + password.
 * Done on the server so no confirmation email is needed (Supabase's free email sender allows only a few emails an hour).
 */
export async function POST(req: NextRequest) {
  let b: { email?: string; password?: string; fullName?: string; phone?: string };
  try { b = await req.json(); } catch { return fail("Bad request."); }
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  const fullName = String(b.fullName || "").trim().slice(0, 80);
  const phone = String(b.phone || "").replace(/[^0-9+]/g, "").slice(0, 16);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Please enter a valid email.");
  if (password.length < 8) return fail("Password must be at least 8 characters.");
  if (fullName.length < 2) return fail("Please enter your name.");
  if (phone.length < 9) return fail("Please enter your phone number.");

  const db = admin();
  const { data, error } = await db.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    const taken = /already|registered|exists/i.test(error?.message ?? "");
    return fail(taken ? "This email already has an account. Please log in, or use Forgot password." : "Could not create the account. Please try again.", taken ? 409 : 500);
  }
  await db.from("profiles").upsert({ id: data.user.id, full_name: fullName, phone });
  return NextResponse.json({ ok: true });
}
