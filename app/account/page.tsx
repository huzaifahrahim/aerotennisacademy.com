import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser, isAdmin } from "@/lib/supabase/server";
import { allowedSessions } from "@/lib/orders";
import { catalog } from "@/lib/catalog";
import { rm, SESSION_TYPES } from "@/lib/pricing";
import { fmtDay, fmtTime } from "@/lib/format";
import AccountActions, { ProfileForm } from "@/components/AccountActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account | Aero Tennis Academy" };

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const db = admin();
  const { coaches, classes } = await catalog();
  const [{ data: profile }, { data: orders }, { data: bookings }, adminUser] = await Promise.all([
    db.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    db.from("orders").select("*").eq("user_id", user.id).neq("status", "cancelled").order("created_at", { ascending: false }),
    db.from("bookings").select("id, order_id, status, slots(starts_at, location, duration_min)").eq("user_id", user.id).neq("status", "cancelled"),
    isAdmin(user.id),
  ]);
  type B = { id: string; order_id: string; status: string; slots: { starts_at: string; location: string } | null };
  const list = (bookings ?? []) as unknown as B[];
  const now = Date.now();
  const upcoming = list.filter((b) => b.slots && new Date(b.slots.starts_at).getTime() > now)
    .sort((a, b) => a.slots!.starts_at.localeCompare(b.slots!.starts_at));
  const label = (o: { kind: string; coach_id: string | null; class_id: string | null; session_type: string | null; pax: number; level: string | null }) =>
    o.kind === "private"
      ? `${SESSION_TYPES.find((t) => t.id === o.session_type)?.name ?? "Private"}${o.session_type === "gp" ? ` (${o.pax})` : ""} with ${coaches.find((c) => c.id === o.coach_id)?.name ?? "coach"}`
      : `${classes.find((c) => c.id === o.class_id)?.name ?? "Group"}${o.level ? `, ${o.level}` : ""}`;

  return (
    <main className="band page"><div className="wrap">
      <div className="between"><div><h2>My account</h2><p className="mute">{user.email}</p></div>
        <div className="row">{adminUser && <Link className="btn alt" href="/admin">Admin</Link>}
          <form action="/auth/logout" method="post"><button className="btn alt">Log out</button></form></div>
      </div>

      <h3 style={{ marginTop: 28 }}>Upcoming sessions</h3>
      {upcoming.length === 0 ? <p className="mute">No upcoming sessions. <Link href="/book" style={{ color: "var(--lime)" }}>Book one</Link></p> :
        <div className="grid">{upcoming.map((b) => {
          const o = orders?.find((x) => x.id === b.order_id);
          return <div className="card" key={b.id}>
            <b style={{ fontFamily: "Archivo", fontSize: 20 }}>{fmtDay(b.slots!.starts_at)}, {fmtTime(b.slots!.starts_at)}</b>
            <p className="mute" style={{ margin: "4px 0 0" }}>{o ? label(o) : ""}<br />{b.slots!.location}{b.status === "held" ? " · awaiting payment" : ""}</p>
            {b.status === "booked" && <AccountActions kind="cancel" id={b.id} />}
          </div>;
        })}</div>}

      <h3 style={{ marginTop: 36 }}>My packages</h3>
      {(orders ?? []).length === 0 ? <p className="mute">Nothing yet.</p> :
        <div className="grid">{orders!.map((o) => {
          const used = list.filter((b) => b.order_id === o.id).length;
          const allowed = allowedSessions(o);
          const left = o.sessions - used;
          return <div className="card" key={o.id}>
            <span className="tag">{o.sessions === 12 ? "12-session package" : "Single session"}</span>
            <h3>{label(o)}</h3>
            <div className="between"><span className="small">Sessions used</span><b>{used} / {o.sessions}</b></div>
            <div className="meter"><i style={{ width: `${(used / o.sessions) * 100}%` }} /></div>
            <p className="small">Total {rm(o.total)} · {o.status === "paid" ? "Paid" : o.status === "partly_paid" ? "1 of 2 instalments paid" : "Awaiting payment"}</p>
            <div className="row">
              {left > 0 && used < allowed && <Link className="btn" href={`/account/book/${o.id}`}>Book next session</Link>}
              {o.status === "partly_paid" && <AccountActions kind="instalment" id={o.id} />}
            </div>
          </div>;
        })}</div>}

      <h3 style={{ marginTop: 36 }}>My details</h3>
      <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} />
    </div></main>
  );
}
