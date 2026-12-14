import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { catalog } from "@/lib/catalog";
import { rm } from "@/lib/pricing";
import { fmtDay, fmtTime, myDay } from "@/lib/format";
import { balances, waLink } from "@/lib/money";
import { orderLabel } from "@/lib/labels";
import PortalNav from "@/components/PortalNav";
import { cancelOrder, markOrderPaid } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Follow up | Aero Tennis Academy" };

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://aerotennisacademy.com";

export default async function FollowUp({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin/followup");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const dayOffset = (await searchParams).day === "today" ? 0 : 1;
  const db = admin();
  const { coaches, classes } = await catalog();
  const day = myDay(dayOffset);

  const [{ data: orders }, { data: slots }] = await Promise.all([
    db.from("orders").select("*").in("status", ["pending", "partly_paid"]).order("created_at", { ascending: false }).limit(200),
    db.from("slots").select("id, starts_at, location, kind, class_id, coach_id").gte("starts_at", day.from).lt("starts_at", day.to).order("starts_at"),
  ]);
  const slotIds = (slots ?? []).map((s) => s.id);
  const { data: bookings } = slotIds.length
    ? await db.from("bookings").select("id, slot_id, user_id, order_id, status").in("slot_id", slotIds).in("status", ["booked", "held"])
    : { data: [] };
  const userIds = [...new Set([...(orders ?? []).map((o) => o.user_id), ...(bookings ?? []).map((b) => b.user_id)])];
  const { data: profiles } = userIds.length ? await db.from("profiles").select("id, full_name, phone").in("id", userIds) : { data: [] };
  const who = (id: string) => profiles?.find((p) => p.id === id);
  const bal = await balances((orders ?? []).map((o) => o.id));
  // Bookings tied to each unpaid order (a "pending" order with no seat is an abandoned checkout)
  const { data: orderSeats } = (orders ?? []).length
    ? await db.from("bookings").select("order_id").in("order_id", (orders ?? []).map((o) => o.id)).neq("status", "cancelled")
    : { data: [] };
  const toCollect = (orders ?? []).filter((o) => (bal.get(o.id)?.due ?? 0) > 0);
  const totalDue = toCollect.reduce((a, o) => a + (bal.get(o.id)?.due ?? 0), 0);
  const tomorrowOrders = new Map<string, Record<string, unknown>>();
  if ((bookings ?? []).length) {
    const { data } = await db.from("orders").select("*").in("id", [...new Set((bookings ?? []).map((b) => b.order_id))]);
    for (const o of data ?? []) tomorrowOrders.set(o.id, o);
  }

  return (
    <main className="band page"><div className="wrap">
      <h2>Follow up & reminders</h2>
      <PortalNav r={r} at="admin" sub="followup" />

      <h3 style={{ marginTop: 24 }}>Payments to collect <span className="small">· {toCollect.length} orders · {rm(totalDue)}</span></h3>
      <p className="small">Tap WhatsApp to open a ready reminder message. When a student pays by cash or bank transfer, tap Cash or Transfer to record it.</p>
      {toCollect.length === 0 ? <p className="mute">All paid. Nothing to follow up.</p> :
        <div className="scroll"><table className="tbl">
          <thead><tr><th>Student</th><th>Order</th><th>Balance</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{toCollect.map((o) => {
            const p = who(o.user_id);
            const b = bal.get(o.id)!;
            const label = orderLabel(o, coaches, classes);
            const seat = (orderSeats ?? []).some((x) => x.order_id === o.id);
            const status = o.status === "partly_paid" ? "2nd instalment due" : seat ? "Unpaid, seat held" : "Checkout not finished";
            const text = `Hi ${p?.full_name?.split(" ")[0] || "there"}, this is Aero Tennis Academy. A friendly reminder that RM${b.due} is still due for your ${o.sessions === 12 ? "12-session package" : "session"} (${label}). You can pay in your account at ${SITE}/account or by bank transfer. Thank you!`;
            const wa = waLink(p?.phone, text);
            return <tr key={o.id}>
              <td><Link href={`/admin/students/${o.user_id}`} style={{ color: "var(--lime)" }}>{p?.full_name || "Student"}</Link><br /><span className="small">{p?.phone}</span></td>
              <td>{label}<br /><span className="small">{o.sessions} session{o.sessions > 1 ? "s" : ""} · {fmtDay(o.created_at)}</span></td>
              <td><b>{rm(b.due)}</b><br /><span className="small">of {rm(o.total)}</span></td>
              <td>{status}</td>
              <td><div className="row" style={{ gap: 6 }}>
                {wa && <a className="btn" style={{ padding: "6px 12px", fontSize: 14 }} href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}
                <form action={markOrderPaid}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="method" value="cash" /><button className="linkbtn">Cash</button></form>
                <form action={markOrderPaid}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="method" value="transfer" /><button className="linkbtn">Transfer</button></form>
                {o.status === "pending" && <form action={cancelOrder}><input type="hidden" name="id" value={o.id} /><button className="linkbtn">Cancel</button></form>}
              </div></td>
            </tr>;
          })}</tbody>
        </table></div>}

      <div className="between" style={{ marginTop: 36 }}>
        <h3 style={{ margin: 0 }}>Class reminders: {dayOffset ? "tomorrow" : "today"} <span className="small">· {fmtDay(day.from)} · {(bookings ?? []).length} students</span></h3>
        <div className="row"><Link className={`btn ${dayOffset === 0 ? "" : "alt"}`} href="/admin/followup?day=today">Today</Link><Link className={`btn ${dayOffset === 1 ? "" : "alt"}`} href="/admin/followup">Tomorrow</Link></div>
      </div>
      {(bookings ?? []).length === 0 ? <p className="mute">No sessions booked {dayOffset ? "tomorrow" : "today"}.</p> :
        <div className="scroll"><table className="tbl">
          <thead><tr><th>Time</th><th>Student</th><th>Session</th><th>Coach</th><th></th></tr></thead>
          <tbody>{(slots ?? []).flatMap((s) => (bookings ?? []).filter((b) => b.slot_id === s.id).map((b) => {
            const p = who(b.user_id);
            const o = tomorrowOrders.get(b.order_id) as Parameters<typeof orderLabel>[0] | undefined;
            const label = o ? orderLabel(o, coaches, classes) : "Tennis";
            const coach = coaches.find((c) => c.id === s.coach_id)?.name;
            const text = `Hi ${p?.full_name?.split(" ")[0] || "there"}, reminder from Aero Tennis Academy: your ${label} session is ${dayOffset ? "tomorrow" : "today"}, ${fmtDay(s.starts_at)} at ${fmtTime(s.starts_at)}, ${s.location}.${b.status === "held" ? " Payment is still pending." : ""} See you on court!`;
            const wa = waLink(p?.phone, text);
            return <tr key={b.id}>
              <td><b>{fmtTime(s.starts_at)}</b><br /><span className="small">{s.location}</span></td>
              <td>{p?.full_name || "Student"}<br /><span className="small">{p?.phone}{b.status === "held" ? " · unpaid" : ""}</span></td>
              <td>{label}</td><td>{coach ?? "Not set"}</td>
              <td>{wa && <a className="btn" style={{ padding: "6px 12px", fontSize: 14 }} href={wa} target="_blank" rel="noreferrer">WhatsApp reminder</a>}</td>
            </tr>;
          }))}</tbody>
        </table></div>}
    </div></main>
  );
}
