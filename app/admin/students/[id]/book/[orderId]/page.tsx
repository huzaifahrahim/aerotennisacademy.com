import { notFound, redirect } from "next/navigation";
import { admin } from "@/lib/supabase/server";
import { adminUser } from "@/lib/adminAuth";
import { isUuid } from "@/lib/http";
import SlotPicker from "@/components/SlotPicker";

export const dynamic = "force-dynamic";

export default async function AdminBook({ params }: { params: Promise<{ id: string; orderId: string }> }) {
  if (!(await adminUser())) redirect("/account");
  const { id, orderId } = await params;
  if (!isUuid(id) || !isUuid(orderId)) notFound();
  const db = admin();
  const [{ data: order }, { data: p }] = await Promise.all([
    db.from("orders").select("id, kind, coach_id, class_id, level").eq("id", orderId).eq("user_id", id).single(),
    db.from("profiles").select("full_name").eq("id", id).maybeSingle(),
  ]);
  if (!order) notFound();
  const query = order.kind === "private" ? `coach=${order.coach_id}` : `class=${order.class_id}${order.level ? `&level=${encodeURIComponent(order.level)}` : ""}`;
  return (
    <main className="band page"><div className="wrap">
      <h2>Book a session for {p?.full_name || "student"}</h2>
      <p className="mute">Uses one session from their package.</p>
      <SlotPicker orderId={order.id} query={query} endpoint="/api/admin/book" back={`/admin/students/${id}`} />
    </div></main>
  );
}
