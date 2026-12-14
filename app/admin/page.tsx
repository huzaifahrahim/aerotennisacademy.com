import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { catalog, LOCATIONS } from "@/lib/catalog";
import { LEVELS, rm } from "@/lib/pricing";
import { fmtDay, fmtTime } from "@/lib/format";
import { addSlots, deleteSlot, setBooking, setSlotCoach } from "./actions";
import { roles } from "@/lib/roles";
import PortalNav from "@/components/PortalNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin | Aero Tennis Academy" };

export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const db = admin();
  const { coaches, classes } = await catalog();
  const from = new Date(Date.now() - 2 * 86400_000).toISOString();
  const [{ data: slots }, { data: bookings }, { data: orders }, { data: profiles }] = await Promise.all([
    db.from("slots").select("*").gt("starts_at", from).order("starts_at").limit(300),
    db.from("bookings").select("id, slot_id, user_id, status").neq("status", "cancelled"),
    db.from("orders").select("*, payments(instalment_no, amount, status, paid_at)").order("created_at", { ascending: false }).limit(50),
    db.from("profiles").select("id, full_name, phone"),
  ]);
  const who = (id: string) => profiles?.find((p) => p.id === id);
  const nameOf = (s: { kind: string; coach_id: string | null; class_id: string | null }) =>
    s.kind === "private" ? coaches.find((c) => c.id === s.coach_id)?.name : classes.find((c) => c.id === s.class_id)?.name;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });

  return (
    <main className="band page"><div className="wrap">
      <h2>Admin</h2>
      <PortalNav r={r} at="admin" sub="slots" />

      <h3 style={{ marginTop: 24 }}>Open new slots</h3>
      <form action={addSlots} className="card">
        <div className="grid">
          <div><label className="f" htmlFor="target">For</label>
            <select className="in" id="target" name="target" required>
              <optgroup label="Private (coach)">{coaches.map((c) => <option key={c.id} value={`private:${c.id}`}>{c.name}</option>)}</optgroup>
              <optgroup label="Group class">{classes.map((c) => <option key={c.id} value={`group:${c.id}`}>{c.name}</option>)}</optgroup>
            </select></div>
          <div><label className="f" htmlFor="date">Date</label><input className="in" type="date" id="date" name="date" min={today} required /></div>
          <div><label className="f" htmlFor="time">Start time</label><input className="in" type="time" id="time" name="time" required /></div>
          <div><label className="f" htmlFor="end">End time (optional)</label><input className="in" type="time" id="end" name="end" /></div>
          <div><label className="f" htmlFor="duration">Minutes per slot (private)</label><input className="in" type="number" id="duration" name="duration" defaultValue={60} min={30} max={240} step={15} /></div>
          <div><label className="f" htmlFor="location">Location</label>
            <input className="in" id="location" name="location" list="locs" defaultValue={LOCATIONS[0].name} required />
            <datalist id="locs">{LOCATIONS.map((l) => <option key={l.name} value={l.name} />)}</datalist></div>
          <div><label className="f" htmlFor="groupCoach">Coach running it (group only)</label>
            <select className="in" id="groupCoach" name="groupCoach" defaultValue=""><option value="">Not set yet</option>{coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="f" htmlFor="level">Level (group only)</label>
            <select className="in" id="level" name="level" defaultValue=""><option value="">All levels</option>
              <optgroup label="Adults">{LEVELS.adult.map((l) => <option key={l} value={l}>{l}</option>)}</optgroup>
              <optgroup label="Kids">{LEVELS.kids.map((l) => <option key={l} value={l}>{l}</option>)}</optgroup></select></div>
          <div><label className="f" htmlFor="capacity">Players (group only)</label><input className="in" type="number" id="capacity" name="capacity" defaultValue={6} min={1} max={30} /></div>
          <div><label className="f" htmlFor="weeks">Repeat weekly for</label>
            <select className="in" id="weeks" name="weeks" defaultValue="1">{[1, 2, 4, 8, 12].map((n) => <option key={n} value={n}>{n === 1 ? "Just this date" : `${n} weeks`}</option>)}</select></div>
        </div>
        <button className="btn" style={{ marginTop: 18 }}>Add slots</button>
        <p className="small" style={{ marginTop: 10 }}>Tip: set an end time to split the window into back-to-back slots, e.g. 7:00 AM to 10:00 AM at 60 minutes opens 7, 8 and 9 AM. Leave it empty for one slot. Group classes set their own length automatically: outdoor and indoor 2 hours, kids and trial 1 hour. Private slots always hold 1 booking.</p>
      </form>

      <h3 style={{ marginTop: 36 }}>Schedule</h3>
      <div className="scroll"><table className="tbl">
        <thead><tr><th>When</th><th>Session</th><th>Location</th><th>Booked</th><th>Players</th><th></th></tr></thead>
        <tbody>{(slots ?? []).map((s) => {
          const bs = (bookings ?? []).filter((b) => b.slot_id === s.id);
          return <tr key={s.id}>
            <td>{fmtDay(s.starts_at)}<br /><span className="small">{fmtTime(s.starts_at)} · {s.duration_min} min</span></td>
            <td>{nameOf(s)}{s.level ? <span className="small"> · {s.level}</span> : ""}{s.kind === "group" && <form action={setSlotCoach} className="row" style={{ gap: 6, marginTop: 4 }}>
              <input type="hidden" name="id" value={s.id} />
              <select className="in" name="coach" defaultValue={s.coach_id ?? ""} style={{ padding: "4px 8px", width: "auto" }}><option value="">No coach</option>{coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <button className="linkbtn">Set</button></form>}</td><td>{s.location}</td><td>{s.taken}/{s.capacity}</td>
            <td>{bs.map((b) => <div key={b.id} className="row" style={{ gap: 6 }}>
              <span>{who(b.user_id)?.full_name || "Customer"} <span className="small">{who(b.user_id)?.phone} · {b.status}</span></span>
              {b.status === "booked" && <form action={setBooking}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="action" value="attended" /><button className="linkbtn">Attended</button></form>}
              {b.status !== "attended" && <form action={setBooking}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="action" value="cancel" /><button className="linkbtn">Cancel</button></form>}
            </div>)}</td>
            <td>{s.taken === 0 && <form action={deleteSlot}><input type="hidden" name="id" value={s.id} /><button className="linkbtn">Delete</button></form>}</td>
          </tr>;
        })}</tbody>
      </table></div>

      <h3 style={{ marginTop: 36 }}>Latest orders</h3>
      <div className="scroll"><table className="tbl">
        <thead><tr><th>Date</th><th>Customer</th><th>Order</th><th>Total</th><th>Payments</th><th>Status</th></tr></thead>
        <tbody>{(orders ?? []).map((o) => <tr key={o.id}>
          <td>{fmtDay(o.created_at)}</td>
          <td>{who(o.user_id)?.full_name}<br /><span className="small">{who(o.user_id)?.phone}</span></td>
          <td>{nameOf(o)}{o.level ? `, ${o.level}` : ""}<br /><span className="small">{o.sessions} session{o.sessions > 1 ? "s" : ""}{o.rackets ? ` · ${o.rackets} racket` : ""}{o.promo_code ? ` · ${o.promo_code}` : ""}</span></td>
          <td>{rm(o.total)}</td>
          <td>{(o.payments ?? []).map((p: { instalment_no: number; amount: number; status: string }) => <div key={p.instalment_no} className="small">#{p.instalment_no} {rm(p.amount)} {p.status}</div>)}</td>
          <td>{o.status}</td>
        </tr>)}</tbody>
      </table></div>
    </div></main>
  );
}
