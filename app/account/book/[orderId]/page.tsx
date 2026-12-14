import { notFound, redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/http";
import SlotPicker from "@/components/SlotPicker";

export const dynamic = "force-dynamic";

export default async function BookFromPackage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const user = await currentUser();
  if (!user) redirect(`/login?next=/account/book/${orderId}`);
  if (!isUuid(orderId)) notFound();
  const { data: order } = await admin().from("orders").select("id, kind, coach_id, class_id, level").eq("id", orderId).eq("user_id", user.id).single();
  if (!order) notFound();
  const query = order.kind === "private" ? `coach=${order.coach_id}` : `class=${order.class_id}${order.level ? `&level=${encodeURIComponent(order.level)}` : ""}`;
  return (
    <main className="band page"><div className="wrap">
      <h2>Book your next session</h2>
      <p className="mute">Pick a time. It uses one session from your package.</p>
      <SlotPicker orderId={order.id} query={query} />
    </div></main>
  );
}
