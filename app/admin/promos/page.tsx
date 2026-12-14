import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import PortalNav from "@/components/PortalNav";
import { deletePromo, savePromo, togglePromo } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Promos | Aero Tennis Academy" };

export default async function Promos() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin/promos");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const db = admin();
  const [{ data: promos, error }, { data: used }] = await Promise.all([
    db.from("promos").select("*").order("created_at", { ascending: false }),
    db.from("orders").select("promo_code").not("promo_code", "is", null).in("status", ["paid", "partly_paid"]),
  ]);
  const uses = (code: string) => (used ?? []).filter((o) => o.promo_code === code).length;

  return (
    <main className="band page"><div className="wrap">
      <h2>Promos</h2>
      <PortalNav r={r} at="admin" sub="promos" />
      {error && <div className="err">The promos table is missing. Run the database update (002_roles.sql) in Supabase first.</div>}
      <p className="small">Codes are not shown on the website. Give them to students yourself. Each account can use a code once. Promos take a percentage off the session price (not racket rental).</p>

      <form action={savePromo} className="card" style={{ marginTop: 18 }}>
        <h3>New promo (or update an existing code)</h3>
        <div className="grid">
          <div><label className="f" htmlFor="code">Code</label><input className="in" id="code" name="code" required placeholder="e.g. RAYA15" style={{ textTransform: "uppercase" }} /></div>
          <div><label className="f" htmlFor="percent">% off</label><input className="in" id="percent" name="percent" type="number" min={1} max={100} step="0.5" required defaultValue={10} /></div>
          <div><label className="f" htmlFor="expires">Ends on (optional)</label><input className="in" id="expires" name="expires" type="date" /></div>
          <div><label className="f" htmlFor="note">Note (optional)</label><input className="in" id="note" name="note" placeholder="Who it is for" /></div>
        </div>
        <button className="btn" style={{ marginTop: 16 }}>Save promo</button>
      </form>

      <div className="scroll" style={{ marginTop: 24 }}><table className="tbl">
        <thead><tr><th>Code</th><th>% off</th><th>Ends</th><th>Used</th><th>Note</th><th>Status</th><th></th></tr></thead>
        <tbody>{(promos ?? []).map((p) => <tr key={p.code}>
          <td><b>{p.code}</b></td><td>{Number(p.percent)}%</td><td>{p.expires_on ?? "No end"}</td><td>{uses(p.code)}</td><td>{p.note}</td>
          <td>{p.active ? "Active" : "Off"}</td>
          <td><div className="row" style={{ gap: 6 }}>
            <form action={togglePromo}><input type="hidden" name="code" value={p.code} /><input type="hidden" name="active" value={p.active ? "0" : "1"} /><button className="linkbtn">{p.active ? "Turn off" : "Turn on"}</button></form>
            {uses(p.code) === 0 && <form action={deletePromo}><input type="hidden" name="code" value={p.code} /><button className="linkbtn">Delete</button></form>}
          </div></td>
        </tr>)}</tbody>
      </table></div>
    </div></main>
  );
}
