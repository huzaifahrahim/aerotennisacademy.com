import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { catalog } from "@/lib/catalog";
import { isUuid } from "@/lib/http";
import StudentOverview from "@/components/StudentOverview";
import PortalNav from "@/components/PortalNav";
import { setPassword, setRoles } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Student | Aero Tennis Academy" };

export default async function Student({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin/students");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = admin();
  const [{ data: p }, { data: u }, { coaches }] = await Promise.all([
    db.from("profiles").select("*").eq("id", id).maybeSingle(),
    db.auth.admin.getUserById(id),
    catalog(),
  ]);
  if (!p) notFound();
  const phone = (p.phone ?? "").replace(/^0/, "60").replace(/[^0-9]/g, "");

  return (
    <main className="band page"><div className="wrap">
      <PortalNav r={r} at="admin" sub="students" />
      <p style={{ marginTop: 10 }}><Link className="linkbtn" href="/admin/students">← All students</Link></p>
      <h2>{p.full_name || "No name"}</h2>
      <p className="mute">{u?.user?.email} · {p.phone} {phone && <a href={`https://wa.me/${phone}`} style={{ color: "var(--lime)" }}>WhatsApp</a>}</p>
      <p className="small">What this student sees in their account. You can also book sessions from their package for them.</p>

      <StudentOverview userId={id} own={false} adminView />

      <div className="grid" style={{ marginTop: 36 }}>
        <form action={setRoles} className="card">
          <h3>Access</h3>
          <input type="hidden" name="id" value={id} />
          <label className="f" htmlFor="coach">Coach portal for</label>
          <select className="in" id="coach" name="coach" defaultValue={p.coach_id ?? ""}>
            <option value="">Not a coach</option>{coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label className="row" style={{ marginTop: 14, gap: 8 }}>
            <input type="checkbox" name="admin" defaultChecked={p.is_admin || p.is_owner} disabled={!r.owner || id === user.id} /> Admin (open slots, follow up, promos){!r.owner && <span className="small"> · only the owner can change this</span>}
          </label>
          <button className="btn" style={{ marginTop: 16 }}>Save access</button>
        </form>
        <form action={setPassword} className="card">
          <h3>Reset password</h3>
          <p className="small">For a student who forgot their password. Set a new one here, then send it to them on WhatsApp. They can change it later in their account.</p>
          <input type="hidden" name="id" value={id} />
          <input className="in" name="password" type="text" minLength={8} required placeholder="New password (8+ characters)" autoComplete="off" />
          <button className="btn alt" style={{ marginTop: 16 }}>Set password</button>
        </form>
      </div>
    </div></main>
  );
}
