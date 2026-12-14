import Link from "next/link";
import { admin, currentUser } from "@/lib/supabase/server";
import { COMING_SOON, LESSON_CATEGORIES, type Lesson } from "@/lib/learn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Learn tennis | Aero Tennis Academy", description: "Lessons, drills and strategy from Aero Tennis Academy coaches." };

export default async function Learn({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const cat = (await searchParams).c;
  const [user, { data }] = await Promise.all([
    currentUser().catch(() => null),
    admin().from("lessons").select("*").eq("published", true).order("sort").order("created_at", { ascending: false }),
  ]);
  const lessons = ((data ?? []) as Lesson[]).filter((l) => !cat || l.category === cat);
  const cats = LESSON_CATEGORIES.filter((c) => (data ?? []).some((l: Lesson) => l.category === c));

  return (
    <main>
      <header className="band learn-hero"><div className="wrap">
        <span className="pill"><i />Aero Learn</span>
        <h1 style={{ fontSize: "clamp(40px,7vw,76px)" }}>Learn tennis <span>the right way.</span></h1>
        <p className="lead">Short lessons from our coaches: technique, footwork and match strategy. Watch, download the guides and bring them to your next session.</p>
        {!user && <div className="cta"><Link className="btn" href="/login?mode=signup&next=/learn">Create a free account</Link><Link className="btn alt" href="/login?next=/learn">Log in</Link></div>}
      </div></header>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap">
        {cats.length > 1 && <div className="acct-tabs" style={{ marginTop: 0 }}>
          <Link href="/learn" className={!cat ? "on" : ""}>All</Link>
          {cats.map((c) => <Link key={c} href={`/learn?c=${encodeURIComponent(c)}`} className={cat === c ? "on" : ""}>{c}</Link>)}
        </div>}

        {(data ?? []).length === 0 ? <>
          <p className="mute">Lessons are on the way. Here is what is coming:</p>
          <div className="lessons">{COMING_SOON.map((l) => <div className="card lesson" key={l.title}>
            <span className="tag">{l.category}</span><h3>{l.title}</h3><span className="small">Coming soon</span>
          </div>)}</div>
        </> : <div className="lessons">{lessons.map((l) => <Link href={`/learn/${l.id}`} className="card lesson" key={l.id}>
          <div className="row" style={{ gap: 6 }}><span className="tag" style={{ margin: 0 }}>{l.category}</span>{l.level && <span className="tag" style={{ margin: 0 }}>{l.level}</span>}</div>
          <h3>{l.title}</h3>
          {l.summary && <p className="mute">{l.summary}</p>}
          <span className="small">{[l.video_url && "Video", l.file_name && "Download"].filter(Boolean).join(" · ") || "Read"}{l.members_only && !user ? " · 🔒 Members" : ""}</span>
        </Link>)}</div>}
      </div></section>
    </main>
  );
}
