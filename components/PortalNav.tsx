import Link from "next/link";
import type { Roles } from "@/lib/roles";

type At = "owner" | "student" | "coach" | "admin";
type AdminAt = "slots" | "followup" | "manual" | "students" | "promos" | "learn";

/** Switch between the portals this login can open. */
export default function PortalNav({ r, at, sub }: { r: Roles; at: At; sub?: AdminAt }) {
  const item = (key: string, on: boolean, href: string, text: string, small = false) =>
    <Link key={key} href={href} className={`btn ${on ? "" : "alt"}`} style={small ? { padding: "8px 14px", fontSize: 14 } : undefined}>{text}</Link>;
  return <>
    {(r.admin || r.coachId) && <div className="portal-nav">
      {r.owner && item("owner", at === "owner", "/owner", "Owner dashboard")}
      {(r.coachId || r.admin) && item("coach", at === "coach", "/coach", "Coach portal")}
      {r.admin && item("admin", at === "admin", "/admin", "Admin portal")}
      {item("student", at === "student", "/account", "My account")}
    </div>}
    {at === "admin" && r.admin && <div className="portal-nav" style={{ marginTop: 0 }}>
      {item("s", sub === "slots", "/admin", "Slots", true)}
      {item("f", sub === "followup", "/admin/followup", "Follow up & reminders", true)}
      {item("m", sub === "manual", "/admin/manual", "Manual booking", true)}
      {item("st", sub === "students", "/admin/students", "Students", true)}
      {item("p", sub === "promos", "/admin/promos", "Promos", true)}
      {item("l", sub === "learn", "/admin/learn", "Learn", true)}
    </div>}
  </>;
}
