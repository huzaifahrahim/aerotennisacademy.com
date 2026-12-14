import Link from "next/link";
import type { Roles } from "@/lib/roles";

/** Top-right "Hi Name" button that opens the account menu (works on phones too). */
export default function AccountMenu({ greeting, role, r }: { greeting: string; role: string; r: Roles }) {
  return (
    <details className="acct">
      <summary aria-label="Account menu">
        <span className="av">{greeting.replace(/^Hi\s+(Coach\s+)?/, "").charAt(0).toUpperCase() || "A"}</span>
        <span className="who"><b>{greeting}</b><small>{role}</small></span>
      </summary>
      <div className="menu">
        <Link href="/account">My account</Link>
        <Link href="/account?tab=packages">My packages</Link>
        {r.owner && <Link href="/owner">Owner dashboard</Link>}
        {(r.coachId || r.admin) && <Link href="/coach">Coach portal</Link>}
        {r.admin && <Link href="/admin">Admin portal</Link>}
        <Link href="/learn">Learn</Link>
        <form action="/auth/logout" method="post"><button>Log out</button></form>
      </div>
    </details>
  );
}
