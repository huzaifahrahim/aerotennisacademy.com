import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import PasswordForm from "./PasswordForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set password | Aero Tennis Academy" };

export default async function PasswordPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account/password");
  return (
    <main className="band page"><div className="wrap narrow">
      <h2>Set your password</h2>
      <p className="mute">{user.email}</p>
      <PasswordForm />
    </div></main>
  );
}
