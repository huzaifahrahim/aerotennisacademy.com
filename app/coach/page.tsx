import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { catalog } from "@/lib/catalog";
import { fmtDay, fmtTime } from "@/lib/format";
import PortalNav from "@/components/PortalNav";
import { markAttended } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coach portal | Aero Tennis Academy" };

export default async function CoachPortal({ searchParams }: { searchParams: Promise<{ coach?: string; past?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/coach");
  const r = await roles(user.id);
  if (!r.coachId && !r.admin) redirect("/account");
  const sp = await searchParams;
  const { coaches, classes } = await catalog();
  // Coaches see their own schedule; admins can switch between coaches.
  const coachId = r.admin ? (coaches.some((c) => c.id === sp.coach) ? sp.coach! : r.coachId ?? coaches[0]?.id) : r.coachId!;
  const coach = coaches.find((c) => c.id === coachId);
  const showPast = sp.past === "1";
  const db = admin();
  const now = new Date();
  const q = db.from("slots").select("*").eq("coach_id", coachId).order("starts_at", { ascending: !showPast }).limit(200);
  const { data: slots } = showPast
    ? await q.lt("starts_at", now.toISOString()).gt("starts_at", new Date(now.getTime() - 30 * 86400_000).toISOString())
    : await q.gte("starts_at", new Date(now.getTime() - 3 * 3600_000).toISOString());
  const ids = (slots ?? []).map((s) => s.id);
  const { data: bookings } = ids.length
    ? await db.from("bookings").select("id, slot_id, user_id, status, orders(session_type, pax, level)").in("slot_id", ids).neq("status", "cancelled")
    : { data: [] };
  const userIds = [...new Set((bookings ?? []).map((b) => b.user_id))];
  const { data: profiles } = userIds.length ? await db.from("profiles").select("id, full_name, phone").in("id", userIds) : { data: [] };
  const who = (id: string) => profiles?.find((p) => p.id === id);

  // Group slots by Malaysia date
  const days = new Map<string, typeof slots>();
  for (const s of slots ?? []) {
    const d = fmtDay(s.starts_at);
    days.set(d, [...(days.get(d) ?? []), s]);
  }
  const booked = (bookings ?? []).length;

  return (
    <main className="band page"><div className="wrap">
      <h2>Coach portal</h2>
      <PortalNav r={r} at="coach" />
      {r.admin && <div className="row" style={{ marginTop: 10 }}>
        {coaches.map((c) => <Link key={c.id} href={`/coach?coach=${c.id}${showPast ? "&past=1" : ""}`} className={`btn ${c.id === coachId ? "" : "alt"}`}>{c.name}</Link>)}
      </div>}
      <div className="between" style={{ marginTop: 18 }}>
        <p className="mute" style={{ margin: 0 }}>{coach?.name} · {showPast ? "last 30 days" : `${(slots ?? []).length} upcoming slots, ${booked} booked`}</p>
        <Link className="linkbtn" href={`/coach?coach=${coachId}${showPast ? "" : "&past=1"}`}>{showPast ? "Show upcoming" : "Show past 30 days"}</Link>
      </div>

      {(slots ?? []).length === 0 && <p className="mute" style={{ marginTop: 20 }}>No slots {showPast ? "in the last 30 days" : "coming up"}.</p>}
      {[...days.entries()].map(([day, list]) => <div key={day} style={{ marginTop: 26 }}>
        <h3>{day}</h3>
        <div className="grid">{list!.map((s) => {
          const bs = (bookings ?? []).filter((b) => b.slot_id === s.id);
          const what = s.kind === "group" ? classes.find((c) => c.id === s.class_id)?.name ?? "Group" : "Private";
          return <div className="card" key={s.id}>
            <div className="between"><b style={{ fontFamily: "Archivo", fontSize: 20 }}>{fmtTime(s.starts_at)}</b><span className="tag" style={{ margin: 0 }}>{bs.length ? `${s.taken}/${s.capacity} booked` : "Open"}</span></div>
            <p className="mute" style={{ margin: "4px 0 10px" }}>{what} · {s.duration_min} min<br />{s.location}</p>
            {bs.map((b) => {
              const o = b.orders as unknown as { session_type: string | null; pax: number; level: string | null } | null;
              const p = who(b.user_id);
              return <div key={b.id} className="between" style={{ borderTop: "1px solid var(--line)", paddingTop: 8, marginTop: 8 }}>
                <span>{p?.full_name || "Student"}<br /><span className="small">
                  {p?.phone && <a href={`https://wa.me/${p.phone.replace(/^0/, "60").replace(/[^0-9]/g, "")}`} style={{ color: "var(--lime)" }}>{p.phone}</a>}
                  {o?.level ? ` · ${o.level}` : ""}{o?.session_type === "pairing" ? " · pairing" : o?.session_type === "gp" ? ` · group of ${o.pax}` : ""} · {b.status === "held" ? "awaiting payment" : b.status}</span></span>
                {b.status === "booked" && <form action={markAttended}><input type="hidden" name="id" value={b.id} /><button className="linkbtn">Attended</button></form>}
              </div>;
            })}
          </div>;
        })}</div>
      </div>)}
    </div></main>
  );
}
