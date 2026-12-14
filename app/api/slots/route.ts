import { NextResponse, type NextRequest } from "next/server";
import { admin } from "@/lib/supabase/server";
import { expireHolds } from "@/lib/orders";

export const dynamic = "force-dynamic";

// Future slots with free seats for one coach (private) or one class (group)
export async function GET(req: NextRequest) {
  const coach = req.nextUrl.searchParams.get("coach");
  const cls = req.nextUrl.searchParams.get("class");
  const level = (req.nextUrl.searchParams.get("level") || "").replace(/[^A-Za-z ]/g, "").slice(0, 40);
  if (!coach && !cls) return NextResponse.json({ slots: [] });
  await expireHolds();
  const now = new Date();
  const until = new Date(now.getTime() + 45 * 86400_000);
  let q = admin().from("slots").select("*")
    .gt("starts_at", now.toISOString()).lt("starts_at", until.toISOString()).order("starts_at");
  q = coach ? q.eq("kind", "private").eq("coach_id", coach) : q.eq("kind", "group").eq("class_id", cls!);
  // A group slot set to a level only shows to that level; slots without a level are open to all
  if (!coach && level) q = q.or(`level.is.null,level.eq."${level}"`);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ slots: data ?? [] });
}
