import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { catalog } from "@/lib/catalog";
import PortalNav from "@/components/PortalNav";
import ManualBooking from "@/components/ManualBooking";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manual booking | Aero Tennis Academy" };

export default async function Manual() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin/manual");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const [{ coaches, classes }, { data: students }] = await Promise.all([
    catalog(),
    admin().from("profiles").select("id, full_name, phone").order("full_name"),
  ]);
  return (
    <main className="band page"><div className="wrap">
      <h2>Manual booking</h2>
      <PortalNav r={r} at="admin" sub="manual" />
      <p className="mute">For students who book by WhatsApp or in person. Prices are worked out the same way as the website.</p>
      <ManualBooking coaches={coaches} classes={classes} students={students ?? []} />
    </div></main>
  );
}
