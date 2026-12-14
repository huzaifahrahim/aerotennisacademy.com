"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { LESSON_CATEGORIES, type Lesson } from "@/lib/learn";
import { LEVELS } from "@/lib/pricing";

/** Add/edit a lesson. Files go straight from the browser to storage, then the form saves the lesson. */
export default function LessonForm({ action, lesson }: { action: (f: FormData) => Promise<void>; lesson?: Lesson }) {
  const [file, setFile] = useState<{ path: string; name: string } | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) { setStatus("File is over 50 MB. For long videos, upload to YouTube and paste the link."); return; }
    setBusy(true); setStatus("Uploading…");
    const res = await fetch("/api/admin/learn-upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fileName: f.name }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setStatus(d.error || "Upload failed."); setBusy(false); return; }
    const { error } = await createClient().storage.from("learn").uploadToSignedUrl(d.path, d.token, f, { contentType: f.type || undefined });
    setBusy(false);
    if (error) { setStatus("Upload failed: " + error.message); return; }
    setFile({ path: d.path, name: f.name });
    setStatus(`Uploaded ${f.name}. Now tap Save lesson.`);
  }

  return <form action={action} className="card">
    {lesson && <input type="hidden" name="id" value={lesson.id} />}
    {file && <><input type="hidden" name="file_path" value={file.path} /><input type="hidden" name="file_name" value={file.name} /></>}
    <div className="grid">
      <div><label className="f">Title</label><input className="in" name="title" required defaultValue={lesson?.title} placeholder="Forehand: grip and swing" /></div>
      <div><label className="f">Category</label><select className="in" name="category" defaultValue={lesson?.category ?? "Technique"}>{LESSON_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
      <div><label className="f">Level</label><select className="in" name="level" defaultValue={lesson?.level ?? ""}><option value="">Everyone</option>{[...LEVELS.adult, "Kids"].map((l) => <option key={l}>{l}</option>)}</select></div>
      <div><label className="f">Order (smaller shows first)</label><input className="in" name="sort" type="number" defaultValue={lesson?.sort ?? 0} /></div>
    </div>
    <label className="f">Short summary</label><input className="in" name="summary" defaultValue={lesson?.summary ?? ""} placeholder="One line about what they will learn" />
    <label className="f">Lesson text (optional)</label><textarea className="in" name="body" rows={6} defaultValue={lesson?.body ?? ""} placeholder="Steps, tips, drills. Leave an empty line between paragraphs." />
    <label className="f">Video link (YouTube, Instagram or Google Drive, optional)</label><input className="in" name="video_url" type="url" defaultValue={lesson?.video_url ?? ""} />
    <label className="f">File to download (PDF, image or short video, up to 50 MB)</label>
    <input className="in" type="file" onChange={upload} disabled={busy} />
    <p className="small">{status || (lesson?.file_name ? `Current file: ${lesson.file_name}. Choose a new file to replace it.` : "")}</p>
    <div className="row" style={{ gap: 18 }}>
      <label className="row" style={{ gap: 6 }}><input type="checkbox" name="members_only" defaultChecked={lesson?.members_only ?? true} /> Members only (must log in)</label>
      <label className="row" style={{ gap: 6 }}><input type="checkbox" name="published" defaultChecked={lesson?.published ?? true} /> Show on website</label>
    </div>
    <button className="btn" style={{ marginTop: 16 }} disabled={busy}>{lesson ? "Save changes" : "Save lesson"}</button>
  </form>;
}
