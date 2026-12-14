import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { catalog } from "@/lib/catalog";
import { rm, round2 } from "@/lib/pricing";
import { fmtDay, fmtTime, myDay } from "@/lib/format";
import { balances } from "@/lib/money";
import { orderLabel } from "@/lib/labels";
import PortalNav from "@/components/PortalNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Owner dashboard | Aero Tennis Academy" };

function monthStart(offset = 0) {
  const [y, m] = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return new Date(`${d.toISOString().slice(0, 10)}T00:00:00+08:00`).toISOString();
}

export default async function Owner() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/owner");
  const r = await roles(user.id);
  if (!r.owner) redirect(r.admin ? "/admin" : "/account");
  const db = admin();
  const { coaches, classes } = await catalog();
  const today = myDay(0), tomorrow = myDay(1);
  const week = new Date(Date.now() + 7 * 86400_000).toISOString();
  const [m0, m1, prev] = [monthStart(0), monthStart(1), monthStart(-1)];

  const [{ data: pays }, { data: open }, { data: weekSlots }, { data: newStudents }, { data: recent }] = await Promise.all([
    db.from("payments").select("amount, paid_at, method, order_id, orders(coach_id, class_id, kind)").eq("status", "paid").gte("paid_at", prev),
    db.from("orders").select("*").in("status", ["pending", "partly_paid"]),
    db.from("slots").select("id, starts_at, coach_id, kind, class_id, capacity, taken, location").gte("starts_at", new Date().toISOString()).lt("starts_at", week).order("starts_at"),
    db.from("profiles").select("id").gte("created_at", m0),
    db.from("payments").select("amount, paid_at, method, user_id, orders(*)").eq("status", "paid").order("paid_at", { ascending: false }).limit(10),
  ]);
  type P = { amount: number; paid_at: string; method: string; orders: { coach_id: string | null; class_id: string | null; kind: string } | null };
  const list = (pays ?? []) as unknown as P[];
  const sum = (xs: P[]) => round2(xs.reduce((a, p) => a + Number(p.amount), 0));
  const thisMonth = list.filter((p) => p.paid_at >= m0 && p.paid_at < m1);
  const lastMonth = list.filter((p) => p.paid_at >= prev && p.paid_at < m0);
  const bal = await balances((open ?? []).map((o) => o.id));
  const toCollect = round2((open ?? []).reduce((a, o) => a + (bal.get(o.id)?.due ?? 0), 0));
  const ws = weekSlots ?? [];
  const inDay = (d: { from: string; to: string }) => ws.filter((s) => s.starts_at >= d.from && s.starts_at < d.to);
  const seats = (xs: typeof ws) => ({ booked: xs.reduce((a, s) => a + s.taken, 0), open: xs.reduce((a, s) => a + Math.max(0, s.capacity - s.taken), 0) });
  const wk = seats(ws);
  const ids = [...new Set((recent ?? []).map((p) => p.user_id))];
  const { data: names } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };

  const Stat = ({ label, value, sub, href }: { label: string; value: string; sub?: string; href?: string }) => {
    const inner = <div className="card"><span className="small">{label}</span><b style={{ display: "block", font: "800 italic 30px Archivo,sans-serif", margin: "6px 0 2px" }}>{value}</b>{sub && <span className="small">{sub}</span>}</div>;
    return href ? <Link href={href} style={{ color: "inherit", textDecoration: "none" }}>{inner}</Link> : inner;
  };

  return (
    <main className="band page"><div className="wrap">
      <h2>Owner dashboard</h2>
      <PortalNav r={r} at="owner" />

      <div className="grid" style={{ marginTop: 20 }}>
        <Stat label="Collected this month" value={rm(sum(thisMonth))} sub={`Last month ${rm(sum(lastMonth))} · ${thisMonth.filter((p) => p.method !== "toyyibpay").length} cash/transfer`} />
        <Stat label="To collect" value={rm(toCollect)} sub={`${(open ?? []).filter((o) => (bal.get(o.id)?.due ?? 0) > 0).length} orders · tap to follow up`} href="/admin/followup" />
        <Stat label="Sessions today" value={String(seats(inDay(today)).booked)} sub={`Tomorrow ${seats(inDay(tomorrow)).booked} · tap for reminders`} href="/admin/followup?day=today" />
        <Stat label="Next 7 days" value={`${wk.booked} booked`} sub={`${wk.open} seats still open in ${ws.length} slots`} href="/admin" />
        <Stat label="New students this month" value={String(newStudents?.length ?? 0)} href="/admin/students" />
      </div>

      <h3 style={{ marginTop: 36 }}>Coaches, next 7 days</h3>
      <div className="scroll"><table className="tbl">
        <thead><tr><th>Coach</th><th>Slots</th><th>Booked</th><th>Open seats</th><th>Collected this month</th><th></th></tr></thead>
        <tbody>{coaches.map((c) => {
          const mine = ws.filter((s) => s.coach_id === c.id);
          const st = seats(mine);
          return <tr key={c.id}><td><b>{c.name}</b><br /><span className="small">{c.title}</span></td><td>{mine.length}</td><td>{st.booked}</td><td>{st.open}</td>
            <td>{rm(sum(thisMonth.filter((p) => p.orders?.coach_id === c.id && p.orders?.kind === "private")))} <span className="small">private</span></td>
            <td><Link className="linkbtn" href={`/coach?coach=${c.id}`}>Open schedule</Link></td></tr>;
        })}
          <tr><td><b>Group classes</b></td><td>{ws.filter((s) => s.kind === "group").length}</td><td>{seats(ws.filter((s) => s.kind === "group")).booked}</td><td>{seats(ws.filter((s) => s.kind === "group")).open}</td>
            <td>{rm(sum(thisMonth.filter((p) => p.orders?.kind === "group")))}</td><td>{ws.some((s) => s.kind === "group" && !s.coach_id) && <span className="small">Some have no coach yet</span>}</td></tr>
        </tbody>
      </table></div>

      <h3 style={{ marginTop: 36 }}>Today</h3>
      {inDay(today).length === 0 ? <p className="mute">No slots today.</p> :
        <div className="scroll"><table className="tbl"><tbody>{inDay(today).map((s) => <tr key={s.id}>
          <td><b>{fmtTime(s.starts_at)}</b></td>
          <td>{s.kind === "group" ? classes.find((c) => c.id === s.class_id)?.name : "Private"}</td>
          <td>{coaches.find((c) => c.id === s.coach_id)?.name ?? "No coach"}</td><td>{s.location}</td><td>{s.taken}/{s.capacity} booked</td>
        </tr>)}</tbody></table></div>}

      <h3 style={{ marginTop: 36 }}>Latest payments</h3>
      {(recent ?? []).length === 0 ? <p className="mute">No payments yet.</p> :
        <div className="scroll"><table className="tbl"><tbody>{(recent ?? []).map((p, i) => <tr key={i}>
          <td>{fmtDay(p.paid_at)}</td>
          <td><Link href={`/admin/students/${p.user_id}`} style={{ color: "var(--lime)" }}>{names?.find((n) => n.id === p.user_id)?.full_name || "Student"}</Link></td>
          <td>{p.orders ? orderLabel(p.orders as unknown as Parameters<typeof orderLabel>[0], coaches, classes) : ""}</td>
          <td><b>{rm(Number(p.amount))}</b></td><td className="small">{p.method}</td>
        </tr>)}</tbody></table></div>}
    </div></main>
  );
}
