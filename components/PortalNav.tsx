import Link from "next/link";
import type { Roles } from "@/lib/roles";

/** Switch between the portals this login can open. */
export default function PortalNav({ r, at }: { r: Roles; at: "student" | "coach" | "admin" | "students" }) {
  if (!r.admin && !r.coachId) return null;
  const item = (key: typeof at, href: string, text: string) =>
    <Link key={key} href={href} className={`btn ${at === key ? "" : "alt"}`}>{text}</Link>;
  return <div className="portal-nav">
    {item("student", "/account", "My account")}
    {(r.coachId || r.admin) && item("coach", "/coach", "Coach portal")}
    {r.admin && item("admin", "/admin", "Admin: slots")}
    {r.admin && item("students", "/admin/students", "Admin: students")}
  </div>;
}
