"use client";
import { useEffect, useMemo, useState } from "react";
import type { Coach, GroupClass, SessionType, Slot } from "@/lib/types";
import { LEVELS, SESSION_TYPES, players, privatePrice, quote, rm } from "@/lib/pricing";
import { fmtDay, fmtTime } from "@/lib/format";

type Student = { id: string; full_name: string | null; phone: string | null };

export default function ManualBooking({ coaches, classes, students }: { coaches: Coach[]; classes: GroupClass[]; students: Student[] }) {
  const [who, setWho] = useState<"new" | "existing">("new");
  const [find, setFind] = useState("");
  const [f, setF] = useState({
    studentId: "", fullName: "", phone: "", email: "",
    kind: "private" as "private" | "group", sessionType: "personal" as SessionType, pax: 3, coachId: coaches[0]?.id ?? "",
    classId: classes[0]?.id ?? "", level: "", slotId: "", sessions: 1, instalments: 1, rackets: 0, promo: "",
    payment: "cash" as "cash" | "transfer" | "unpaid",
  });
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ userId: string; total: number } | null>(null);
  const set = (p: Partial<typeof f>) => setF((s) => ({ ...s, ...p }));

  const cls = classes.find((c) => c.id === f.classId);
  const coach = coaches.find((c) => c.id === f.coachId);
  const isTrial = f.kind === "group" && f.classId === "trial";
  const levels = f.kind === "group" && cls?.audience ? LEVELS[cls.audience] : [];
  const query = f.kind === "private" ? `coach=${f.coachId}` : `class=${f.classId}${f.level ? `&level=${encodeURIComponent(f.level)}` : ""}`;
  useEffect(() => {
    setSlots(null); set({ slotId: "" });
    fetch(`/api/slots?${query}`).then((r) => r.json()).then((d) => setSlots(d.slots ?? [])).catch(() => setSlots([]));
  }, [query]);

  const per = f.kind === "private" ? (coach ? privatePrice(coach, f.sessionType, f.pax) : 0) : Number(cls?.price ?? 0);
  const q = quote({ perSession: per, players: f.kind === "private" ? players(f.sessionType, f.pax) : 1, sessions: isTrial ? 1 : (f.sessions as 1 | 12), rackets: f.rackets, promo: null, instalments: f.instalments as 1 | 2 });
  const matches = useMemo(() => {
    const t = find.trim().toLowerCase();
    return students.filter((s) => !t || `${s.full_name} ${s.phone}`.toLowerCase().includes(t)).slice(0, 30);
  }, [find, students]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const body = { ...f, studentId: who === "existing" ? f.studentId : "", sessions: isTrial ? 1 : f.sessions };
    const res = await fetch("/api/admin/manual-booking", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setErr(d.error || "Something went wrong."); return; }
    setDone({ userId: d.userId, total: d.total });
  }

  if (done) return <div className="panel">
    <div className="note">Booking saved. Total {rm(done.total)}{f.payment === "unpaid" ? ", not paid yet (it is in Follow up)" : `, paid by ${f.payment}`}.</div>
    <div className="row"><a className="btn" href={`/admin/students/${done.userId}`}>Open student</a><a className="btn alt" href="/admin/manual">New booking</a></div>
  </div>;

  return <form className="panel" onSubmit={submit}>
    {err && <div className="err">{err}</div>}
    <h3>1. Student</h3>
    <div className="tabs"><button type="button" className={who === "new" ? "on" : ""} onClick={() => setWho("new")}>New student</button><button type="button" className={who === "existing" ? "on" : ""} onClick={() => setWho("existing")}>Existing student</button></div>
    {who === "new" ? <div className="grid">
      <div><label className="f">Full name</label><input className="in" required value={f.fullName} onChange={(e) => set({ fullName: e.target.value })} /></div>
      <div><label className="f">Phone (WhatsApp)</label><input className="in" type="tel" required value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></div>
      <div><label className="f">Email (optional)</label><input className="in" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} /></div>
    </div> : <>
      <input className="in" placeholder="Search name or phone" value={find} onChange={(e) => setFind(e.target.value)} />
      <select className="in" required size={Math.min(6, Math.max(2, matches.length))} style={{ marginTop: 8 }} value={f.studentId} onChange={(e) => set({ studentId: e.target.value })}>
        {matches.map((s) => <option key={s.id} value={s.id}>{s.full_name || "No name"} · {s.phone}</option>)}
      </select>
    </>}

    <h3 style={{ marginTop: 24 }}>2. Session</h3>
    <div className="tabs"><button type="button" className={f.kind === "private" ? "on" : ""} onClick={() => set({ kind: "private" })}>Private</button><button type="button" className={f.kind === "group" ? "on" : ""} onClick={() => set({ kind: "group" })}>Group</button></div>
    {f.kind === "private" ? <div className="grid">
      <div><label className="f">Coach</label><select className="in" value={f.coachId} onChange={(e) => set({ coachId: e.target.value })}>{coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><label className="f">Type</label><select className="in" value={f.sessionType} onChange={(e) => set({ sessionType: e.target.value as SessionType })}>{SESSION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.detail})</option>)}</select></div>
      {f.sessionType === "gp" && <div><label className="f">Players</label><select className="in" value={f.pax} onChange={(e) => set({ pax: Number(e.target.value) })}><option value={3}>3</option><option value={4}>4</option></select></div>}
    </div> : <div className="grid">
      <div><label className="f">Class</label><select className="in" value={f.classId} onChange={(e) => set({ classId: e.target.value, level: "" })}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      {levels.length > 0 && <div><label className="f">Level</label><select className="in" required value={f.level} onChange={(e) => set({ level: e.target.value })}><option value="">Choose</option>{levels.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>}
    </div>}

    <label className="f" style={{ marginTop: 14 }}>First session time (optional)</label>
    <select className="in" value={f.slotId} onChange={(e) => set({ slotId: e.target.value })}>
      <option value="">{slots === null ? "Loading…" : slots.length ? "Book the time later" : "No open slots. Book later"}</option>
      {(slots ?? []).filter((s) => s.capacity > s.taken).map((s) => <option key={s.id} value={s.id}>{fmtDay(s.starts_at)}, {fmtTime(s.starts_at)} · {s.location}{s.kind === "group" ? ` · ${s.capacity - s.taken} left` : ""}</option>)}
    </select>

    <h3 style={{ marginTop: 24 }}>3. Package and payment</h3>
    <div className="grid">
      {!isTrial && <div><label className="f">Package</label><select className="in" value={f.sessions} onChange={(e) => set({ sessions: Number(e.target.value), instalments: 1 })}><option value={1}>1 session</option><option value={12}>12 sessions (RM5 off each)</option></select></div>}
      {!isTrial && f.sessions === 12 && <div><label className="f">Pay in</label><select className="in" value={f.instalments} onChange={(e) => set({ instalments: Number(e.target.value) })}><option value={1}>Full</option><option value={2}>2 instalments</option></select></div>}
      <div><label className="f">Racket rental</label><select className="in" value={f.rackets} onChange={(e) => set({ rackets: Number(e.target.value) })}>{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 0 ? "None" : `${n} racket${n > 1 ? "s" : ""}`}</option>)}</select></div>
      <div><label className="f">Promo code (optional)</label><input className="in" value={f.promo} onChange={(e) => set({ promo: e.target.value.toUpperCase() })} /></div>
      <div><label className="f">Payment</label><select className="in" value={f.payment} onChange={(e) => set({ payment: e.target.value as typeof f.payment })}>
        <option value="cash">Paid cash</option><option value="transfer">Paid bank transfer</option><option value="unpaid">Not paid yet</option></select></div>
    </div>
    <div className="note" style={{ marginTop: 16 }}>
      Total {rm(q.total)}{f.promo ? " before promo" : ""}{q.instalments === 2 ? ` · paying ${rm(q.first)} now, ${rm(q.second)} later` : ""}
    </div>
    <button className="btn" style={{ marginTop: 8, width: "100%" }} disabled={busy}>{busy ? "Saving…" : "Save booking"}</button>
  </form>;
}
