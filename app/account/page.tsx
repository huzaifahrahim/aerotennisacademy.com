import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { ProfileForm } from "@/components/AccountActions";
import StudentOverview from "@/components/StudentOverview";
import PortalNav from "@/components/PortalNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account | Aero Tennis Academy" };

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const [{ data: profile }, r] = await Promise.all([
    admin().from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    roles(user.id),
  ]);

  return (
    <main className="band page"><div className="wrap">
      <div className="between"><div><h2>{profile?.full_name ? `Hi, ${profile.full_name.split(" ")[0]}` : "My account"}</h2><p className="mute">{user.email}</p></div>
        <form action="/auth/logout" method="post"><button className="btn alt">Log out</button></form>
      </div>
      <PortalNav r={r} at="student" />

      <StudentOverview userId={user.id} own />

      <h3 style={{ marginTop: 36 }}>My details</h3>
      <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} />
      <p style={{ marginTop: 14 }}><Link className="linkbtn" href="/account/password">Change password</Link></p>
    </div></main>
  );
}
