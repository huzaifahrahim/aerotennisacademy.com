import { catalog } from "@/lib/catalog";
import { admin, currentUser } from "@/lib/supabase/server";
import BookingWizard from "@/components/BookingWizard";

export const metadata = { title: "Book a session | Aero Tennis Academy" };
export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { coaches, classes } = await catalog();
  const user = await currentUser().catch(() => null);
  let profile = { full_name: "", phone: "" };
  if (user) {
    const { data } = await admin().from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
    profile = { full_name: data?.full_name ?? "", phone: data?.phone ?? "" };
  }
  return (
    <main className="band page" id="book"><div className="wrap">
      <h2>Book a session</h2>
      <p className="mute">Choose your session, pick a time and pay securely with FPX or card through ToyyibPay.</p>
      <BookingWizard
        coaches={coaches} classes={classes} loggedIn={!!user} profile={profile}
        start={{ type: sp.type, coach: sp.coach, cls: sp.class, resume: sp.resume === "1" }}
      />
    </div></main>
  );
}
