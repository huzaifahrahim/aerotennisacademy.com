import { currentUser } from "./supabase/server";
import { roles } from "./roles";

/** The signed-in admin/owner, or null. */
export async function adminUser() {
  const user = await currentUser();
  if (!user) return null;
  return (await roles(user.id)).admin ? user : null;
}
