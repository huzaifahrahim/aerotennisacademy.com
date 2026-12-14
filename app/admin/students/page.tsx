import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { catalog } from "@/lib/catalog";
import { fmtDay } from "@/lib/format";
import PortalNav from "@/components/PortalNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Students | Aero Tennis Academy" };

export default async function Students({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin/students");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const q = ((await searchParams).q || "").trim().toLowerCase();
  const db = admin();
  const { coaches } = await catalog();
  const [{ data: profiles }, { data: users }, { data: orders }] = await Promise.all([
    db.from("profiles").select("id, full_name, phone, is_admin, coach_id, created_at").order("created_at", { ascending: false }),
    db.auth.admin.listUsers({ perPage: 1000 }),
    db.from("orders").select("user_id, sessions, status").neq("status", "cancelled"),
  ]);
  const email = (id: string) => users?.users.find((u) => u.id === id)?.email ?? "";
  const rows = (profiles ?? []).filter((p) => !q || [p.full_name, p.phone, email(p.id)].some((v) => (v ?? "").toLowerCase().includes(q)));

  return (
    <main className="band page"><div className="wrap">
      <h2>Students</h2>
      <PortalNav r={r} at="admin" sub="students" />
      <form className="row" style={{ marginTop: 14 }}>
        <input className="in" name="q" defaultValue={q} placeholder="Search name, phone or email" style={{ maxWidth: 360 }} />
        <button className="btn alt">Search</button>
      </form>
      <p className="small">{rows.length} accounts</p>
      <div className="scroll"><table className="tbl">
        <thead><tr><th>Name</th><th>Contact</th><th>Packages</th><th>Role</th><th>Joined</th><th></th></tr></thead>
        <tbody>{rows.map((p) => {
          const os = (orders ?? []).filter((o) => o.user_id === p.id);
          const role = [p.is_admin && "Admin", p.coach_id && (coaches.find((c) => c.id === p.coach_id)?.name ?? "Coach")].filter(Boolean).join(", ") || "Student";
          return <tr key={p.id}>
            <td><b>{p.full_name || "No name"}</b></td>
            <td>{p.phone}<br /><span className="small">{email(p.id)}</span></td>
            <td>{os.length ? `${os.length} (${os.filter((o) => o.status === "paid" || o.status === "partly_paid").length} paid)` : "None"}</td>
            <td>{role}</td>
            <td>{fmtDay(p.created_at)}</td>
            <td><Link className="linkbtn" href={`/admin/students/${p.id}`}>Open</Link></td>
          </tr>;
        })}</tbody>
      </table></div>
    </div></main>
  );
}
