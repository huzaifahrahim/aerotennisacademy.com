"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AccountActions({ kind, id }: { kind: "cancel" | "instalment"; id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirming, setConfirming] = useState(false);

  async function run() {
    setBusy(true); setErr("");
    const res = kind === "cancel"
      ? await fetch("/api/bookings", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ bookingId: id }) })
      : await fetch("/api/pay-instalment", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: id }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(d.error || "Something went wrong."); setBusy(false); return; }
    if (d.url) { window.location.href = d.url; return; }
    setBusy(false); setConfirming(false); router.refresh();
  }

  if (kind === "instalment") return <>
    <button className="btn" type="button" disabled={busy} onClick={run}>{busy ? "Opening ToyyibPay…" : "Pay 2nd instalment"}</button>
    {err && <div className="err">{err}</div>}
  </>;
  return <div style={{ marginTop: 8 }}>
    {!confirming ? <button className="linkbtn" type="button" onClick={() => setConfirming(true)}>Cancel this session</button>
      : <div className="row"><span className="small">Cancel and return the session to your package?</span>
        <button className="btn alt" type="button" disabled={busy} onClick={run}>Yes, cancel</button>
        <button className="linkbtn" type="button" onClick={() => setConfirming(false)}>Keep it</button></div>}
    {err && <div className="err">{err}</div>}
  </div>;
}

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [f, setF] = useState({ fullName, phone });
  const [saved, setSaved] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    setSaved(true);
  }
  return <form className="card" onSubmit={save} style={{ maxWidth: 560 }}>
    <label className="f" htmlFor="pname">Full name</label>
    <input className="in" id="pname" value={f.fullName} onChange={(e) => { setF({ ...f, fullName: e.target.value }); setSaved(false); }} />
    <label className="f" htmlFor="pphone">Phone (WhatsApp)</label>
    <input className="in" id="pphone" type="tel" value={f.phone} onChange={(e) => { setF({ ...f, phone: e.target.value }); setSaved(false); }} />
    <div className="row" style={{ marginTop: 16 }}><button className="btn">Save</button>{saved && <span className="small">Saved</span>}</div>
  </form>;
}
