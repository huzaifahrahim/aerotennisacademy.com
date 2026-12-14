"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export default function PasswordForm() {
  const [p, setP] = useState({ a: "", b: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (p.a.length < 8) return setErr("Password must be at least 8 characters.");
    if (p.a !== p.b) return setErr("The two passwords do not match.");
    setBusy(true); setErr("");
    const { error } = await createClient().auth.updateUser({ password: p.a });
    setBusy(false);
    if (error) setErr(error.message); else setDone(true);
  }
  if (done) return <div className="panel"><div className="note">Password saved. Next time, log in with your email and this password.</div><a className="btn" href="/account">Go to my account</a></div>;
  return <form className="panel" onSubmit={save}>
    {err && <div className="err">{err}</div>}
    <label className="f" htmlFor="pa">New password</label>
    <input className="in" id="pa" type="password" minLength={8} required autoComplete="new-password" value={p.a} onChange={(e) => setP({ ...p, a: e.target.value })} />
    <label className="f" htmlFor="pb">Type it again</label>
    <input className="in" id="pb" type="password" minLength={8} required autoComplete="new-password" value={p.b} onChange={(e) => setP({ ...p, b: e.target.value })} />
    <button className="btn" style={{ marginTop: 18, width: "100%" }} disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
  </form>;
}
