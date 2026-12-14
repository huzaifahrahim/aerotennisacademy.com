"use client";
import { useEffect, useState } from "react";
import type { Slot } from "@/lib/types";
import { fmtDay, fmtDayKey, fmtTime } from "@/lib/format";

export default function SlotPicker({ orderId, query, endpoint = "/api/bookings", back = "/account" }: { orderId: string; query: string; endpoint?: string; back?: string }) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [sel, setSel] = useState<Slot | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetch(`/api/slots?${query}`).then((r) => r.json()).then((d) => setSlots(d.slots ?? [])).catch(() => setSlots([])); }, [query]);

  async function book() {
    if (!sel) return;
    setBusy(true); setErr("");
    const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, slotId: sel.id }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(d.error || "Something went wrong."); setBusy(false); return; }
    window.location.href = back;
  }

  const days: Record<string, Slot[]> = {};
  for (const s of slots ?? []) (days[fmtDayKey(s.starts_at)] ||= []).push(s);
  return <div className="panel">
    {err && <div className="err">{err}</div>}
    {slots === null && <p className="mute">Loading times…</p>}
    {slots?.length === 0 && <div className="note">No open slots right now. New times are added every week.</div>}
    {Object.entries(days).map(([k, list]) => <div className="daygroup" key={k}>
      <h4>{fmtDay(list[0].starts_at)}</h4>
      <div className="slots">{list.map((s) => {
        const left = s.capacity - s.taken;
        return <button key={s.id} type="button" className={`opt${sel?.id === s.id ? " sel" : ""}`} disabled={left <= 0} onClick={() => setSel(s)}>
          <b>{fmtTime(s.starts_at)}</b><small>{s.location}</small>{s.kind === "group" && left > 0 && <small>{left} left</small>}
        </button>;
      })}</div>
    </div>)}
    <div className="nav2"><a className="btn alt" href={back}>Back</a><button className="btn" type="button" disabled={!sel || busy} onClick={book}>{busy ? "Booking…" : "Confirm booking"}</button></div>
  </div>;
}
