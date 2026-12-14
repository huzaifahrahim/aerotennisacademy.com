import Link from "next/link";
import { notFound } from "next/navigation";
import { admin, currentUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/http";
import { youtubeEmbed, type Lesson } from "@/lib/learn";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = admin();
  const [{ data }, user] = await Promise.all([
    db.from("lessons").select("*").eq("id", id).eq("published", true).maybeSingle(),
    currentUser().catch(() => null),
  ]);
  const l = data as Lesson | null;
  if (!l) notFound();
  const locked = l.members_only && !user;
  const embed = locked ? null : youtubeEmbed(l.video_url);
  const download = !locked && l.file_path ? (await db.storage.from("learn").createSignedUrl(l.file_path, 3600, { download: l.file_name || true })).data?.signedUrl : null;

  return (
    <main className="band page"><div className="wrap narrow">
      <p><Link className="linkbtn" href="/learn">← All lessons</Link></p>
      <div className="row" style={{ gap: 6 }}><span className="tag" style={{ margin: 0 }}>{l.category}</span>{l.level && <span className="tag" style={{ margin: 0 }}>{l.level}</span>}</div>
      <h2 style={{ marginTop: 12 }}>{l.title}</h2>
      {l.summary && <p className="lead">{l.summary}</p>}

      {locked ? <div className="panel" style={{ marginTop: 20 }}>
        <h3>For Aero members</h3>
        <p className="mute">Create a free account or log in to watch and download this lesson.</p>
        <div className="row"><Link className="btn" href={`/login?mode=signup&next=/learn/${l.id}`}>Create account</Link><Link className="btn alt" href={`/login?next=/learn/${l.id}`}>Log in</Link></div>
      </div> : <>
        {embed && <div className="video"><iframe src={embed} title={l.title} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen /></div>}
        {!embed && l.video_url && <p><a className="btn alt" href={l.video_url} target="_blank" rel="noreferrer">Watch the video</a></p>}
        {l.body && <div className="lesson-body">{l.body.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div>}
        {download && <a className="btn" href={download} style={{ marginTop: 18 }}>Download {l.file_name || "file"}</a>}
      </>}
    </div></main>
  );
}
