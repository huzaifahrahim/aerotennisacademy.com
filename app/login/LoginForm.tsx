"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

type Mode = "login" | "signup" | "forgot";

export default function LoginForm() {
  const params = useSearchParams();
  const raw = params.get("next") || "/account";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/account";
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "login");
  const [f, setF] = useState({ email: "", password: "", fullName: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState(params.get("error") ? "That link has expired. Please try again." : "");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const go = (m: Mode) => { setMode(m); setError(""); setMsg(""); };

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await createClient().auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) { setBusy(false); setError("Email or password is not right."); return; }
    window.location.href = next;
  }

  async function signup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); setError(d.error || "Could not create the account."); return; }
    const { error } = await createClient().auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) { setBusy(false); setMode("login"); setError("Account created. Please log in."); return; }
    window.location.href = next;
  }

  async function forgot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await createClient().auth.resetPasswordForEmail(f.email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/account/password`,
    });
    setBusy(false);
    if (error) setError(/rate/i.test(error.message) ? "Too many emails right now. Please WhatsApp us and we will reset it for you." : error.message);
    else setMsg(`If ${f.email} has an account, a reset link is on its way. Check spam too.`);
  }

  return (
    <div className="panel">
      {mode !== "forgot" && <div className="tabs">
        <button type="button" className={mode === "login" ? "on" : ""} onClick={() => go("login")}>Log in</button>
        <button type="button" className={mode === "signup" ? "on" : ""} onClick={() => go("signup")}>Create account</button>
      </div>}
      {error && <div className="err">{error}</div>}
      {msg && <div className="note">{msg}</div>}

      {mode === "login" && <form onSubmit={login}>
        <label className="f" htmlFor="email">Email</label>
        <input className="in" id="email" type="email" required autoComplete="email" value={f.email} onChange={set("email")} />
        <label className="f" htmlFor="password">Password</label>
        <input className="in" id="password" type="password" required autoComplete="current-password" value={f.password} onChange={set("password")} />
        <button className="btn" style={{ marginTop: 18, width: "100%" }} disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <button type="button" className="linkbtn" onClick={() => go("forgot")}>Forgot password?</button>
      </form>}

      {mode === "signup" && <form onSubmit={signup}>
        <label className="f" htmlFor="name">Full name</label>
        <input className="in" id="name" required autoComplete="name" value={f.fullName} onChange={set("fullName")} />
        <label className="f" htmlFor="phone">Phone (WhatsApp)</label>
        <input className="in" id="phone" type="tel" required autoComplete="tel" value={f.phone} onChange={set("phone")} />
        <label className="f" htmlFor="semail">Email</label>
        <input className="in" id="semail" type="email" required autoComplete="email" value={f.email} onChange={set("email")} />
        <label className="f" htmlFor="spass">Password (at least 8 characters)</label>
        <input className="in" id="spass" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set("password")} />
        <button className="btn" style={{ marginTop: 18, width: "100%" }} disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>}

      {mode === "forgot" && <form onSubmit={forgot}>
        <label className="f" htmlFor="femail">Your email</label>
        <input className="in" id="femail" type="email" required autoComplete="email" value={f.email} onChange={set("email")} />
        <button className="btn" style={{ marginTop: 18, width: "100%" }} disabled={busy}>{busy ? "Sending…" : "Email me a reset link"}</button>
        <button type="button" className="linkbtn" onClick={() => go("login")}>Back to log in</button>
      </form>}
    </div>
  );
}
