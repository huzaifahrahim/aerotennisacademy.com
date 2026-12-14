"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

export default function LoginForm() {
  const params = useSearchParams();
  const raw = params.get("next") || "/account";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/account";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "That login link has expired. Please request a new code." : "");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (error) setError(error.message); else setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setError("That code is not right or has expired."); else window.location.href = next;
  }

  return (
    <div className="panel">
      {error && <div className="err">{error}</div>}
      {!sent ? (
        <form onSubmit={send}>
          <label className="f" htmlFor="email">Email</label>
          <input className="in" id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn" style={{ marginTop: 18, width: "100%" }} disabled={busy}>{busy ? "Sending…" : "Email me a login link"}</button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <div className="note">We sent a login email to <b>{email}</b>. Open it on this phone or computer and tap the link. Check spam if you cannot find it.</div>
          <label className="f" htmlFor="code">Got a 6-digit code instead? Enter it here</label>
          <input className="in" id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn" style={{ marginTop: 18, width: "100%" }} disabled={busy}>{busy ? "Checking…" : "Log in"}</button>
          <button type="button" className="linkbtn" onClick={() => { setSent(false); setCode(""); }}>Use a different email</button>
        </form>
      )}
    </div>
  );
}
