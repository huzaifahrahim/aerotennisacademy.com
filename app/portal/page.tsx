import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";

export const dynamic = "force-dynamic";

// After login, open the right portal: owner > admin > coach > student
export default async function Portal() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const r = await roles(user.id);
  redirect(r.owner ? "/owner" : r.admin ? "/admin" : r.coachId ? "/coach" : "/account");
}
