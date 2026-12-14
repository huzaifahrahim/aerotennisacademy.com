import Link from "next/link";
import { admin } from "@/lib/supabase/server";
import { allowedSessions } from "@/lib/orders";
import { catalog } from "@/lib/catalog";
import { rm, SESSION_TYPES } from "@/lib/pricing";
import { fmtDay, fmtTime } from "@/lib/format";
import AccountActions from "./AccountActions";
import { balances } from "@/lib/money";

type Order = { id: string; kind: string; coach_id: string | null; class_id: string | null; session_type: string | null; pax: number; level: string | null; sessions: number; status: string; instalments: number; total: number; promo_code: string | null };
type B = { id: string; order_id: string; status: string; slots: { starts_at: string; location: string } | null };

/** A student's sessions and packages. `own` shows the buttons a student uses on their own account. */
export type Tab = "sessions" | "packages" | "history" | "all";

/** Counts for the summary row on the account page. */
export async function studentSummary(userId: string) {
  const db = admin();
  const [{ data: orders }, { data: bookings }] = await Promise.all([
    db.from("orders").select("id, sessions, status").eq("user_id", userId).in("status", ["paid", "partly_paid", "pending"]),
    db.from("bookings").select("order_id, status, slots(starts_at)").eq("user_id", userId).neq("status", "cancelled"),
  ]);
  const bs = (bookings ?? []) as unknown as { order_id: string; slots: { starts_at: string } | null }[];
  const upcoming = bs.filter((b) => b.slots && new Date(b.slots.starts_at).getTime() > Date.now()).length;
  const live = (orders ?? []).filter((o) => o.status !== "pending");
  const left = live.reduce((a, o) => a + Math.max(0, o.sessions - bs.filter((b) => b.order_id === o.id).length), 0);
  const bal = await balances((orders ?? []).filter((o) => o.status === "partly_paid" || (o.status === "pending" && bs.some((b) => b.order_id === o.id))).map((o) => o.id));
  const owed = [...bal.values()].reduce((a, b) => a + b.due, 0);
  return { upcoming, left, owed };
}

export default async function StudentOverview({ userId, own, adminView = false, tab = "all" }: { userId: string; own: boolean; adminView?: boolean; tab?: Tab }) {
  const db = admin();
  const { coaches, classes } = await catalog();
  const [{ data: orders }, { data: bookings }] = await Promise.all([
    db.from("orders").select("*").eq("user_id", userId).neq("status", "cancelled").order("created_at", { ascending: false }),
    db.from("bookings").select("id, order_id, status, slots(starts_at, location)").eq("user_id", userId).neq("status", "cancelled"),
  ]);
  const list = (bookings ?? []) as unknown as B[];
  const now = Date.now();
  const upcoming = list.filter((b) => b.slots && new Date(b.slots.starts_at).getTime() > now)
    .sort((a, b) => a.slots!.starts_at.localeCompare(b.slots!.starts_at));
  const past = list.filter((b) => b.slots && new Date(b.slots.starts_at).getTime() <= now)
    .sort((a, b) => b.slots!.starts_at.localeCompare(a.slots!.starts_at)).slice(0, tab === "history" ? 100 : 12);
  const label = (o: Order) =>
    o.kind === "private"
      ? `${SESSION_TYPES.find((t) => t.id === o.session_type)?.name ?? "Private"}${o.session_type === "gp" ? ` (${o.pax})` : ""} with ${coaches.find((c) => c.id === o.coach_id)?.name ?? "coach"}`
      : `${classes.find((c) => c.id === o.class_id)?.name ?? "Group"}${o.level ? `, ${o.level}` : ""}`;
  const os = (orders ?? []) as Order[];
  const bal = await balances(os.map((o) => o.id));
  // Owed: 2nd instalments, plus unpaid orders that hold a session (not abandoned checkouts)
  const owed = os.filter((o) => o.status === "partly_paid" || (o.status === "pending" && list.some((b) => b.order_id === o.id))).reduce((a, o) => a + (bal.get(o.id)?.due ?? 0), 0);

  const show = (t: Tab) => tab === "all" || tab === t;
  return <>
    {owed > 0 && tab !== "history" && <div className="note" style={{ marginTop: 20 }}>Balance to pay: <b>{rm(owed)}</b>{own ? ". Pay the 2nd instalment from your package below, or WhatsApp us." : ""}</div>}
    {show("sessions") && <><h3 style={{ marginTop: 28 }}>Upcoming sessions</h3>
    {upcoming.length === 0 ? <p className="mute">No upcoming sessions.{own && <> <Link href="/book" style={{ color: "var(--lime)" }}>Book one</Link></>}</p> :
      <div className="grid">{upcoming.map((b) => {
        const o = os.find((x) => x.id === b.order_id);
        return <div className="card" key={b.id}>
          <b style={{ fontFamily: "Archivo", fontSize: 20 }}>{fmtDay(b.slots!.starts_at)}, {fmtTime(b.slots!.starts_at)}</b>
          <p className="mute" style={{ margin: "4px 0 0" }}>{o ? label(o) : ""}<br />{b.slots!.location}{b.status === "held" ? " · awaiting payment" : ""}</p>
          {own && b.status === "booked" && <AccountActions kind="cancel" id={b.id} />}
        </div>;
      })}</div>}</>}

    {show("packages") && <><h3 style={{ marginTop: 36 }}>{own ? "My packages" : "Packages"}</h3>
    {os.length === 0 ? <p className="mute">Nothing yet.</p> :
      <div className="grid">{os.map((o) => {
        const used = list.filter((b) => b.order_id === o.id).length;
        const allowed = allowedSessions(o);
        const left = o.sessions - used;
        return <div className="card" key={o.id}>
          <span className="tag">{o.sessions === 12 ? "12-session package" : "Single session"}</span>
          <h3>{label(o)}</h3>
          <div className="between"><span className="small">Sessions used</span><b>{used} / {o.sessions}</b></div>
          <div className="meter"><i style={{ width: `${(used / o.sessions) * 100}%` }} /></div>
          <p className="small">Total {rm(o.total)}{o.promo_code ? ` (promo ${o.promo_code})` : ""} · Paid {rm(bal.get(o.id)?.paid ?? 0)}{(bal.get(o.id)?.due ?? 0) > 0 ? <> · <b style={{ color: "var(--lime)" }}>Balance {rm(bal.get(o.id)!.due)}</b></> : ""}<br />{o.status === "paid" ? "Fully paid" : o.status === "partly_paid" ? "1 of 2 instalments paid" : "Awaiting payment"}</p>
          {adminView && left > 0 && <div className="row"><Link className="btn alt" href={`/admin/students/${userId}/book/${o.id}`}>Book a session for them</Link></div>}
          {own && <div className="row">
            {left > 0 && used < allowed && <Link className="btn" href={`/account/book/${o.id}`}>Book next session</Link>}
            {o.status === "partly_paid" && <AccountActions kind="instalment" id={o.id} />}
          </div>}
        </div>;
      })}</div>}</>}

    {show("history") && (past.length === 0 ? (tab === "history" ? <p className="mute" style={{ marginTop: 28 }}>No past sessions yet.</p> : null) : <>
      <h3 style={{ marginTop: 36 }}>Past sessions</h3>
      <div className="scroll"><table className="tbl"><tbody>{past.map((b) => {
        const o = os.find((x) => x.id === b.order_id);
        return <tr key={b.id}><td>{fmtDay(b.slots!.starts_at)}, {fmtTime(b.slots!.starts_at)}</td><td>{o ? label(o) : ""}</td><td>{b.slots!.location}</td><td>{b.status}</td></tr>;
      })}</tbody></table></div>
    </>)}
  </>;
}
