import Link from "next/link";
import { redirect } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { roles } from "@/lib/roles";
import type { Lesson } from "@/lib/learn";
import PortalNav from "@/components/PortalNav";
import LessonForm from "@/components/LessonForm";
import { deleteLesson, saveLesson } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Learn admin | Aero Tennis Academy" };

export default async function LearnAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin/learn");
  const r = await roles(user.id);
  if (!r.admin) redirect("/account");
  const edit = (await searchParams).edit;
  const { data, error } = await admin().from("lessons").select("*").order("sort").order("created_at", { ascending: false });
  const lessons = (data ?? []) as Lesson[];
  const editing = lessons.find((l) => l.id === edit);

  return (
    <main className="band page"><div className="wrap">
      <h2>Learn</h2>
      <PortalNav r={r} at="admin" sub="learn" />
      {error && <div className="err">The lessons table is missing. Run the Learn database update (003_learn.sql) in Supabase first.</div>}
      <p className="small">Lessons show on the Learn page. Members-only lessons need a login to watch or download.</p>
      <h3 style={{ marginTop: 20 }}>{editing ? `Edit: ${editing.title}` : "Add a lesson"}</h3>
      <LessonForm key={editing?.id ?? "new"} action={saveLesson} lesson={editing} />
      {editing && <p><Link className="linkbtn" href="/admin/learn">Cancel editing</Link></p>}

      <h3 style={{ marginTop: 32 }}>Lessons ({lessons.length})</h3>
      <div className="scroll"><table className="tbl">
        <thead><tr><th>Title</th><th>Category</th><th>Has</th><th>Access</th><th></th></tr></thead>
        <tbody>{lessons.map((l) => <tr key={l.id}>
          <td><b>{l.title}</b>{!l.published && <span className="small"> · hidden</span>}</td><td>{l.category}{l.level ? ` · ${l.level}` : ""}</td>
          <td className="small">{[l.video_url && "Video", l.file_name && "File", l.body && "Text"].filter(Boolean).join(", ")}</td>
          <td>{l.members_only ? "Members" : "Everyone"}</td>
          <td><div className="row" style={{ gap: 6 }}>
            <Link className="linkbtn" href={`/learn/${l.id}`}>View</Link>
            <Link className="linkbtn" href={`/admin/learn?edit=${l.id}`}>Edit</Link>
            <form action={deleteLesson}><input type="hidden" name="id" value={l.id} /><button className="linkbtn">Delete</button></form>
          </div></td>
        </tr>)}</tbody>
      </table></div>
    </div></main>
  );
}
