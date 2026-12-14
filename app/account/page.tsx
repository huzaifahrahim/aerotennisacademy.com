import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import { rm } from "@/lib/pricing";
import { ProfileForm } from "@/components/AccountActions";
import StudentOverview, { studentSummary, type Tab } from "@/components/StudentOverview";
import PortalNav from "@/components/PortalNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account | Aero Tennis Academy" };

const TABS: { id: Tab | "profile"; name: string }[] = [
  { id: "sessions", name: "My sessions" }, { id: "packages", name: "Packages & payments" },
  { id: "history", name: "History" }, { id: "profile", name: "Profile" },
];

export default async function Account({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const raw = (await searchParams).tab;
  const tab = (TABS.some((t) => t.id === raw) ? raw : "sessions") as Tab | "profile";
  const [{ data: profile }, r, sum] = await Promise.all([
    admin().from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    roles(user.id),
    studentSummary(user.id),
  ]);

  return (
    <main className="band page"><div className="wrap">
      <div className="between"><div><h2>{profile?.full_name ? `Hi, ${profile.full_name.split(" ")[0]}` : "My account"}</h2><p className="mute" style={{ margin: 0 }}>{user.email}</p></div>
        <Link className="btn" href="/book">Book a session</Link>
      </div>
      <PortalNav r={r} at="student" />

      <div className="sumrow">
        <Link href="/account?tab=sessions"><b>{sum.upcoming}</b><span>Upcoming sessions</span></Link>
        <Link href="/account?tab=packages"><b>{sum.left}</b><span>Sessions left in packages</span></Link>
        <Link href="/account?tab=packages"><b style={sum.owed > 0 ? { color: "var(--lime)" } : undefined}>{rm(sum.owed)}</b><span>Balance to pay</span></Link>
      </div>

      <div className="acct-tabs" role="tablist" aria-label="Account sections">
        {TABS.map((t) => <Link key={t.id} href={`/account?tab=${t.id}`} className={tab === t.id ? "on" : ""}>{t.name}</Link>)}
      </div>

      {tab === "profile" ? <>
        <h3 style={{ marginTop: 24 }}>My details</h3>
        <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} />
        <p style={{ marginTop: 14 }}><Link className="linkbtn" href="/account/password">Change password</Link></p>
        <form action="/auth/logout" method="post" style={{ marginTop: 10 }}><button className="btn alt">Log out</button></form>
      </> : <StudentOverview userId={user.id} own tab={tab} />}
    </div></main>
  );
}
