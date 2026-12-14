import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "crypto";
import { admin } from "@/lib/supabase/server";
import { adminUser } from "@/lib/adminAuth";
import { fail } from "@/lib/http";

// Gives the admin's browser a one-time link to upload a lesson file straight to storage (skips the website's size limit)
export async function POST(req: NextRequest) {
  if (!(await adminUser())) return fail("Not allowed.", 403);
  const { fileName } = await req.json().catch(() => ({}));
  const clean = String(fileName || "file").replace(/[^\w.\- ]/g, "").replace(/\s+/g, "-").slice(-80) || "file";
  const path = `${new Date().toISOString().slice(0, 7)}/${randomBytes(6).toString("hex")}-${clean}`;
  const { data, error } = await admin().storage.from("learn").createSignedUploadUrl(path);
  if (error || !data) return fail("Storage is not ready. Run the Learn database update (003_learn.sql) first.", 500);
  return NextResponse.json({ path: data.path, token: data.token });
}
