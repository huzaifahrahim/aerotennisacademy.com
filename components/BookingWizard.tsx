"use client";
import { useEffect, useMemo, useState } from "react";
import type { Coach, GroupClass, SessionType, Slot } from "@/lib/types";
import type { Promo } from "@/lib/pricing";
import { LEVELS, SESSION_TYPES, RACKET_PRICE, players, privatePrice, quote, rm } from "@/lib/pricing";
import { fmtDay, fmtDayKey, fmtTime } from "@/lib/format";

type State = {
  step: number; mode: "private" | "group" | null; sessionType: SessionType | null; pax: number;
  coachId: string | null; classId: string | null; level: string | null; slot: Slot | null;
  sessions: 1 | 12 | null; instalments: 1 | 2; rackets: number; promo: string; fullName: string; phone: string;
};
const KEY = "aero-booking";
const blank = (mode: State["mode"] = null): State => ({
  step: 0, mode, sessionType: null, pax: 3, coachId: null, classId: null, level: null, slot: null,
  sessions: null, instalments: 1, rackets: 0, promo: "", fullName: "", phone: "",
});

export default function BookingWizard(props: {
  coaches: Coach[]; classes: GroupClass[]; loggedIn: boolean;
  profile: { full_name: string; phone: string };
  start: { type?: string; coach?: string; cls?: string; resume?: boolean };
}) {
  const { coaches, classes, loggedIn, profile, start } = props;
  const [S, setS] = useState<State>(() => {
    const s = blank("private");
    if (start.type === "group") { s.mode = "group"; s.step = 1; if (start.cls && classes.some((c) => c.id === start.cls)) { s.classId = start.cls; s.step = start.cls === "trial" ? 2 : 2; } }
    else if (start.type === "private") { s.mode = "private"; s.step = 1; if (start.coach && coaches.some((c) => c.id === start.coach)) { s.coachId = start.coach; } }
    return s;
  });
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<Promo | null>(null);
  const [promoMsg, setPromoMsg] = useState("");
  async function applyPromo() {
    const code = promoInput.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) { setPromo(null); set({ promo: "" }); setPromoMsg(""); return; }
    const d = await fetch(`/api/promo?code=${encodeURIComponent(code)}`).then((r) => r.json()).catch(() => ({ ok: false, error: "Could not check the code" }));
    if (d.ok) { setPromo(d.promo); set({ promo: d.promo.code }); setPromoMsg(`Code applied: ${d.promo.percent}% off sessions`); }
    else { setPromo(null); set({ promo: "" }); setPromoMsg(d.error || "Code not valid"); }
  }

  // Restore a booking in progress after logging in
  useEffect(() => {
    if (!start.resume) return;
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) setS(JSON.parse(saved));
    } catch { /* storage unavailable */ }
  }, [start.resume]);
  useEffect(() => {
    setS((s) => ({ ...s, fullName: s.fullName || profile.full_name, phone: s.phone || profile.phone }));
  }, [profile.full_name, profile.phone]);

  // Re-check a promo restored after logging in
  useEffect(() => {
    if (S.promo && !promo) { setPromoInput(S.promo); fetch(`/api/promo?code=${encodeURIComponent(S.promo)}`).then((r) => r.json()).then((d) => { if (d.ok) { setPromo(d.promo); setPromoMsg(`Code applied: ${d.promo.percent}% off sessions`); } }).catch(() => {}); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [S.promo]);
  const set = (patch: Partial<State>) => setS((s) => ({ ...s, ...patch }));
  const coach = coaches.find((c) => c.id === S.coachId) || null;
  const cls = classes.find((c) => c.id === S.classId) || null;
  const isTrial = S.mode === "group" && S.classId === "trial";

  const flow = useMemo(() => {
    if (S.mode === "private") return ["Type", "Session", "Coach", "Schedule", "Package", "Add-ons", "Payment"];
    if (isTrial) return ["Type", "Class", "Schedule", "Add-ons", "Payment"];
    if (cls && !cls.audience) return ["Type", "Class", "Schedule", "Package", "Add-ons", "Payment"];
    return ["Type", "Class", "Level", "Schedule", "Package", "Add-ons", "Payment"];
  }, [S.mode, isTrial, cls]);
  const name = flow[S.step];

  // Load open slots when reaching the schedule step
  const slotKey = S.mode === "private" ? `coach=${S.coachId}` : `class=${S.classId}${S.level ? `&level=${encodeURIComponent(S.level)}` : ""}`;
  useEffect(() => {
    if (name !== "Schedule") return;
    setSlots(null);
    fetch(`/api/slots?${slotKey}`).then((r) => r.json()).then((d) => setSlots(d.slots ?? [])).catch(() => setSlots([]));
  }, [name, slotKey]);

  const perSession = S.mode === "private" ? (coach && S.sessionType ? privatePrice(coach, S.sessionType, S.pax) : 0) : cls ? Number(cls.price) : 0;
  const nPlayers = S.mode === "private" ? players(S.sessionType ?? undefined, S.pax) : 1;
  const q = quote({ perSession, players: nPlayers, sessions: isTrial ? 1 : S.sessions ?? 1, rackets: S.rackets, promo: S.promo && promo?.code === S.promo ? promo : null, instalments: S.instalments });

  const ready: Record<string, boolean> = {
    Type: !!S.mode, Session: !!S.sessionType, Coach: !!S.coachId, Class: !!S.classId, Level: !!S.level,
    Schedule: !!S.slot, Package: !!S.sessions, "Add-ons": true, Payment: S.fullName.trim().length > 1 && S.phone.replace(/\D/g, "").length >= 9,
  };

  function next() { setError(""); set({ step: Math.min(S.step + 1, flow.length - 1) }); document.getElementById("book")?.scrollIntoView({ block: "start" }); }
  function back() { setError(""); set({ step: Math.max(S.step - 1, 0) }); }

  function goLogin() {
    try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ }
    window.location.href = `/login?next=${encodeURIComponent("/book?resume=1")}`;
  }

  async function pay() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: S.mode, sessionType: S.sessionType, pax: S.pax, coachId: S.coachId, classId: S.classId, level: S.level,
          slotId: S.slot?.id, sessions: isTrial ? 1 : S.sessions, instalments: S.instalments, rackets: S.rackets,
          promo: S.promo, fullName: S.fullName, phone: S.phone,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.url) throw new Error(d.error || "Something went wrong.");
      try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
      window.location.href = d.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const Opt = (p: { sel: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) => (
    <button type="button" className={`opt${p.sel ? " sel" : ""}`} onClick={p.onClick} disabled={p.disabled}>{p.children}</button>
  );

  let body: React.ReactNode = null;
  if (name === "Type") body = <>
    <h3>Choose a session type</h3>
    <div className="opts">
      <Opt sel={S.mode === "private"} onClick={() => S.mode !== "private" && setS(blank("private"))}><b>Private session</b>Pick your own coach and time</Opt>
      <Opt sel={S.mode === "group"} onClick={() => S.mode !== "group" && setS(blank("group"))}><b>Group session</b>Classes by level, coach assigned by Aero</Opt>
    </div></>;
  if (name === "Session") body = <>
    <h3>How many players?</h3>
    <div className="opts">{SESSION_TYPES.map((t) => <Opt key={t.id} sel={S.sessionType === t.id} onClick={() => set({ sessionType: t.id })}><b>{t.name}</b>{t.detail}</Opt>)}</div>
    {S.sessionType === "gp" && <><p className="small">Number of players</p><div className="seg">{[3, 4].map((n) => <Opt key={n} sel={S.pax === n} onClick={() => set({ pax: n })}><b>{n} players</b></Opt>)}</div></>}
  </>;
  if (name === "Coach") body = <>
    <h3>Choose your coach</h3>
    <p className="small">{SESSION_TYPES.find((t) => t.id === S.sessionType)?.name}{S.sessionType === "gp" ? `, ${S.pax} players` : ""}, per 1-hour session.</p>
    <div className="opts">{coaches.map((c) => <Opt key={c.id} sel={S.coachId === c.id} onClick={() => set({ coachId: c.id, slot: null })}>
      <b>{c.name}</b><span className="mute">{c.title}</span>
      <span className="price">{rm(privatePrice(c, S.sessionType!, S.pax))} / session{S.sessionType === "gp" ? ` (${rm(c.price_group_pp)}/pax)` : ""}</span>
    </Opt>)}</div></>;
  if (name === "Class") body = <>
    <h3>Choose a class</h3>
    <div className="opts">{classes.map((g) => <Opt key={g.id} sel={S.classId === g.id} onClick={() => set({ classId: g.id, level: null, slot: null, sessions: g.id === "trial" ? 1 : S.sessions })}>
      <b>{g.name}</b>{g.description}{g.limited && <span className="badge" style={{ margin: "6px 0 0" }}>Limited slots</span>}<span className="price">{rm(g.price)}</span>
    </Opt>)}</div>
    <p className="small">Coach is assigned by Aero for each group session.</p></>;
  if (name === "Level" && cls?.audience) body = <>
    <h3>Choose your level</h3>
    <div className="opts">{LEVELS[cls.audience].map((l) => <Opt key={l} sel={S.level === l} onClick={() => set({ level: l })}><b>{l}</b></Opt>)}</div></>;
  if (name === "Schedule") {
    const days: Record<string, Slot[]> = {};
    for (const s of slots ?? []) (days[fmtDayKey(s.starts_at)] ||= []).push(s);
    body = <>
      <h3>{S.mode === "private" ? `${coach?.name}'s schedule` : `Pick a ${cls?.name.toLowerCase()} time`}</h3>
      <p className="small">{S.mode === "private" ? "Pick the date and time of your first session. Remaining package sessions are booked later from your account." : "Full classes are crossed out."}</p>
      {slots === null && <p className="mute">Loading times…</p>}
      {slots?.length === 0 && <div className="note">No open slots right now. New times are added every week, or WhatsApp us to arrange one.</div>}
      {Object.entries(days).map(([k, list]) => <div className="daygroup" key={k}>
        <h4>{fmtDay(list[0].starts_at)}</h4>
        <div className="slots">{list.map((s) => {
          const left = s.capacity - s.taken;
          return <Opt key={s.id} sel={S.slot?.id === s.id} disabled={left <= 0} onClick={() => set({ slot: s })}>
            <b>{fmtTime(s.starts_at)}</b><small>{s.location}</small>{s.kind === "group" && left > 0 && <small>{left} left</small>}
          </Opt>;
        })}</div>
      </div>)}
    </>;
  }
  if (name === "Package") {
    const p12 = quote({ perSession, players: nPlayers, sessions: 12, rackets: 0, instalments: 1 }).base;
    body = <>
      <h3>Choose a package</h3>
      <div className="opts">
        <Opt sel={S.sessions === 1} onClick={() => set({ sessions: 1, instalments: 1 })}><b>Single session</b>Pay as you go<span className="price">{rm(perSession)}</span></Opt>
        <Opt sel={S.sessions === 12} onClick={() => set({ sessions: 12 })}><b>12 sessions</b>RM5 off every session{nPlayers > 1 ? " per player" : ""}, save {rm(perSession * 12 - p12)}<span className="price">{rm(p12)}</span></Opt>
      </div>
      {S.sessions === 12 && <><p className="small">How would you like to pay?</p><div className="seg">
        <Opt sel={S.instalments === 1} onClick={() => set({ instalments: 1 })}><b>Pay in full</b>{rm(p12)} today</Opt>
        <Opt sel={S.instalments === 2} onClick={() => set({ instalments: 2 })}><b>2 instalments</b>{rm(Math.ceil(p12 / 2 * 100) / 100)} today, the rest later</Opt>
      </div><p className="small">With instalments, the first 6 sessions can be booked straight away and the other 6 after the second payment.</p></>}
    </>;
  }
  if (name === "Add-ons") body = <>
    <h3>Need a racket?</h3>
    <div className="qty">
      <div className="grow"><b>Racket rental</b><br /><span className="small">RM{RACKET_PRICE} per racket, per session</span></div>
      <button type="button" aria-label="Fewer rackets" onClick={() => set({ rackets: Math.max(0, S.rackets - 1) })}>−</button>
      <output>{S.rackets}</output>
      <button type="button" aria-label="More rackets" onClick={() => set({ rackets: Math.min(4, S.rackets + 1) })}>+</button>
    </div>
    <p className="small">Optional. Skip if you bring your own.</p></>;
  if (name === "Payment") {
    const what = S.mode === "group" ? `${cls?.name}${S.level ? ", " + S.level : ""}`
      : `${SESSION_TYPES.find((t) => t.id === S.sessionType)?.name}${S.sessionType === "gp" ? ` (${S.pax} players)` : ""} with ${coach?.name}`;
    body = <>
      <h3>Summary and payment</h3>
      <div className="sum">
        <div><span>{what}</span><span /></div>
        {S.slot && <div><span>First session</span><span>{fmtDay(S.slot.starts_at)}, {fmtTime(S.slot.starts_at)}</span></div>}
        {S.slot && <div><span>Location</span><span>{S.slot.location}</span></div>}
        <div><span>{isTrial || S.sessions === 1 ? "1 session" : "12 sessions"}</span><span>{rm(q.base)}</span></div>
        {q.rackets > 0 && <div><span>Racket rental × {S.rackets}</span><span>{rm(q.rackets)}</span></div>}
        {q.discount > 0 && <div><span>Promo {q.promo}{promo ? ` (${promo.percent}%)` : ""}</span><span>-{rm(q.discount)}</span></div>}
        <div><span>Total</span><span>{rm(q.total)}</span></div>
        {q.instalments === 2 && <div><span>Pay today (1 of 2)</span><span>{rm(q.first)}</span></div>}
      </div>
      <label className="f" htmlFor="promo">Promo code</label>
      <div className="promo">
        <input id="promo" placeholder="If you have one" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} />
        <button className="btn alt" type="button" onClick={applyPromo}>Apply</button>
        <span className="small">{promoMsg}</span>
      </div>
      {!loggedIn ? <div className="note" style={{ marginTop: 20 }}>
        <p style={{ margin: "0 0 12px" }}>Log in or create your account to pay. Your package and remaining sessions are kept in your account.</p>
        <button className="btn" type="button" onClick={goLogin}>Log in to continue</button>
      </div> : <>
        <div className="grid" style={{ marginTop: 12 }}>
          <div><label className="f" htmlFor="fullName">Full name</label><input className="in" id="fullName" autoComplete="name" value={S.fullName} onChange={(e) => set({ fullName: e.target.value })} /></div>
          <div><label className="f" htmlFor="phone">Phone (WhatsApp)</label><input className="in" id="phone" type="tel" autoComplete="tel" value={S.phone} onChange={(e) => set({ phone: e.target.value })} /></div>
        </div>
        <p className="small" style={{ marginTop: 14 }}>You will be taken to ToyyibPay to pay by FPX online banking or card.</p>
      </>}
    </>;
  }

  return (
    <div className="panel">
      <ol className="steps">{flow.map((s, i) => <li key={s} className={i === S.step ? "on" : i < S.step ? "done" : ""}>{s}</li>)}</ol>
      {error && <div className="err">{error}</div>}
      {body}
      <div className="nav2">
        <button className="btn alt" type="button" onClick={back} style={{ visibility: S.step > 0 ? "visible" : "hidden" }}>Back</button>
        {name === "Payment"
          ? loggedIn && <button className="btn" type="button" disabled={!ready.Payment || busy} onClick={pay}>{busy ? "Opening ToyyibPay…" : `Pay ${rm(q.first)}`}</button>
          : <button className="btn" type="button" disabled={!ready[name]} onClick={next}>Next</button>}
      </div>
    </div>
  );
}
