import Link from "next/link";
import { catalog, COACH_PHOTOS, GALLERY, LOCATIONS, WHATSAPP, WHATSAPP_DISPLAY } from "@/lib/catalog";
import { rm } from "@/lib/pricing";

export const revalidate = 300;

const PROGRAMS = [
  { name: "Aero Mini", text: "Tennis for young kids with soft balls and mini courts, built around coordination and fun." },
  { name: "Aero Kano", text: "Games and challenges: match play, mini tournaments and social sessions between students." },
  { name: "Aero Tour", text: "Trips and tournament entries with the Aero team." },
  { name: "Collaborations", text: "Partnerships with brands, companies and communities for special events and corporate sessions." },
];

export default async function Home() {
  const { coaches, classes } = await catalog();
  const trial = classes.find((c) => c.id === "trial");
  return (
    <main>
      <header className="hero band" id="top">
        <div className="wrap">
          <div>
            <span className="pill"><i />Now booking at UM, PKNS KJ and partner condos</span>
            <h1>Play tennis with <span>correct technique.</span></h1>
            <p className="lead">Aero Tennis Academy coaches adults and kids, from the very first rally to match play. Choose your coach, pick a time and book in a few taps.</p>
            <div className="cta">
              <Link className="btn" href="/book?type=private">Book a private session</Link>
              <Link className="btn alt" href="/book?type=group">Join a group session</Link>
            </div>
            <div className="facts">
              {trial && <div><b><i>RM</i>{Number(trial.price)}</b>Trial session</div>}
              <div><b>{coaches.length}</b>Coaches</div>
              <div><b>{LOCATIONS.length}</b>Locations</div>
            </div>
          </div>
          <CourtArt trialPrice={trial ? Number(trial.price) : undefined} />
        </div>
      </header>

      <div className="marquee" aria-hidden="true"><div>
        {[0, 1].map((k) => <span key={k}>{["Newcomers", "Beginner", "Upper Beginner", "Intermediate", "Advanced", "Kids", "Universiti Malaya", "PKNS Kelana Jaya", "Partner condos", "Correct technique"].map((w) => <em key={w}>{w}</em>)}</span>)}
      </div></div>

      <section className="band" id="services"><div className="wrap">
        <div className="sec-head"><h2>What we do</h2><p className="mute">Two ways to train with Aero. Rates are per 1-hour session unless stated.</p></div>
        <div className="svc">
          <div className="card">
            <span className="tag">Private session</span>
            <h3>Your own coach, your own time</h3>
            <p className="mute">Choose your coach, schedule and package. The fastest way to build correct technique.</p>
            <div className="scroll"><table className="rates">
              <thead><tr><th>Coach</th><th>1-to-1</th><th>Pairing</th><th>Group 3-4</th></tr></thead>
              <tbody>{coaches.map((c) => (
                <tr key={c.id}><td><b>{c.name}</b><br /><span className="small">{c.title}</span></td>
                  <td>{rm(c.price_personal)}</td><td>{rm(c.price_pairing)}</td><td>{rm(c.price_group_pp)}/pax</td></tr>
              ))}</tbody>
            </table></div>
            <Link className="btn" href="/book?type=private">Book private</Link>
          </div>
          <div className="card">
            <span className="tag">Group session</span>
            <h3>Train with players at your level</h3>
            <p className="mute">Coach assigned by Aero. Adults: Newcomers, Beginner, Upper Beginner, Intermediate, Advanced. Kids: Newcomers to Intermediate.</p>
            <ul className="list">{classes.map((g) => (
              <li key={g.id}><span>{g.name}{g.limited && <span className="badge">Limited slots</span>}<br /><span className="small">{g.description}</span></span><b>{rm(g.price)}</b></li>
            ))}</ul>
            <Link className="btn" href="/book?type=group">Join a group</Link>
          </div>
        </div>
        <p className="small" style={{ marginTop: 20 }}>12-session package: RM5 off every session, payable in 2 instalments. Racket rental RM10 per racket.</p>
      </div></section>

      <section className="band" id="coaches" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="sec-head"><h2>Meet the coaches</h2><p className="mute">Pick the coach that fits your goals. Rates are for a 1-to-1 hour.</p></div>
        <div className="coaches">{coaches.map((c) => (
          <div className="card coach" key={c.id}>
            <div className="ph">{COACH_PHOTOS[c.id] ? <img src={COACH_PHOTOS[c.id]} alt={c.name} loading="lazy" /> : <><span>{c.name.split(" ").pop()?.[0]}</span><em>Photo coming soon</em></>}</div>
            <div className="rank">{c.title}</div>
            <h3 style={{ font: "800 italic 28px Archivo,sans-serif", margin: "4px 0 0" }}>{c.name}</h3>
            <div className="from"><span><span className="small">1-to-1 from</span><br /><b>{rm(c.price_personal)}</b></span>
              <Link className="btn alt" href={`/book?type=private&coach=${c.id}`}>Book {c.name.split(" ").pop()}</Link></div>
          </div>
        ))}</div>
      </div></section>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="sec-head"><h2>How booking works</h2></div>
        <div className="how">
          <div><i>1</i><b>Choose</b><span className="small">Private or group, and your coach or level.</span></div>
          <div><i>2</i><b>Schedule</b><span className="small">Pick a date, time and court.</span></div>
          <div><i>3</i><b>Package</b><span className="small">Single session, or 12 sessions with RM5 off each.</span></div>
          <div><i>4</i><b>Pay</b><span className="small">FPX or card through ToyyibPay. Track sessions in your account.</span></div>
        </div>
      </div></section>

      <section className="band" id="gallery" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="sec-head"><h2>On court with Aero</h2><p className="mute">Real sessions, real progress.</p></div>
        <div className="gallery">
          {GALLERY.map((g, i) => <figure key={g.src} className={i === 0 ? "big" : ""}><img src={g.src} alt={g.alt} loading="lazy" /></figure>)}
          {Array.from({ length: Math.max(0, 4 - GALLERY.length) }, (_, i) => <figure key={`ph${i}`} className="ph"><span>Group photos<br />coming soon</span></figure>)}
        </div>
      </div></section>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="learn-teaser card">
          <div><span className="tag">Aero Learn</span><h2 style={{ margin: "4px 0 8px" }}>Keep learning between sessions</h2>
            <p className="mute" style={{ margin: 0 }}>Forehand, backhand, serve, footwork and match strategy. Short lessons and downloadable guides from our coaches.</p></div>
          <Link className="btn" href="/learn">Open Learn</Link>
        </div>
      </div></section>

      <section className="band" id="programs"><div className="wrap">
        <div className="sec-head"><h2>Programs and events</h2><p className="mute">More than lessons. Tap to see details.</p></div>
        {PROGRAMS.map((p) => <details key={p.name}><summary>{p.name}</summary><p>{p.text} Full details coming soon.</p></details>)}
      </div></section>

      <section className="band loc" id="locations" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="sec-head"><h2>Where we coach</h2><p className="mute">Three kinds of venues around the Klang Valley.</p></div>
        <div className="grid">{LOCATIONS.map((l) => (
          <div className="card" key={l.name}>
            <div className="pin"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z" fill="#b4ef5f" /><circle cx="12" cy="9" r="2.5" fill="#06170f" /></svg></div>
            <h3>{l.name}</h3><p>{l.detail}</p>
          </div>
        ))}</div>
      </div></section>

      <section className="band" id="contact" style={{ background: "var(--bg2)", borderTop: "1px solid var(--line)" }}><div className="wrap">
        <h2>Contact us</h2>
        <div className="grid">
          <div className="card"><h3>WhatsApp</h3><p className="mute">{WHATSAPP_DISPLAY}</p><a className="btn" href={`https://wa.me/${WHATSAPP}`}>Chat on WhatsApp</a></div>
          <div className="card"><h3>Trial slots</h3><p className="mute">RM55 per person, 1 hour, max 4 players. Limited slots, opened from time to time.</p></div>
        </div>
      </div></section>

      <section className="band cta-band" style={{ textAlign: "center" }}><div className="wrap">
        <h2>Your first hit starts here.</h2>
        <p className="mute" style={{ marginInline: "auto" }}>Try a 1-hour trial, or book a coach today.</p>
        <div className="row" style={{ justifyContent: "center", marginTop: 24 }}>
          <Link className="btn" href="/book?type=group&class=trial">Book a trial</Link>
          <a className="btn alt" href={`https://wa.me/${WHATSAPP}`}>WhatsApp us</a>
        </div>
      </div></section>
    </main>
  );
}

function CourtArt({ trialPrice }: { trialPrice?: number }) {
  return (
    <div className="stagev" aria-hidden="true">
      <div className="courtcard">
        <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a7a47" /><stop offset="1" stopColor="#174d2c" /></linearGradient>
            <radialGradient id="bl" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ecffb8" /><stop offset="1" stopColor="#9ed94a" /></radialGradient>
            <radialGradient id="lt" cx=".7" cy=".1" r=".9"><stop offset="0" stopColor="#ffffff" stopOpacity=".22" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
            <pattern id="mesh" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0L5 5M5 0L0 5" stroke="#fff" strokeOpacity=".45" strokeWidth=".7" /></pattern>
          </defs>
          <rect width="400" height="500" fill="#0f3520" />
          <rect x="70" y="30" width="260" height="440" rx="2" fill="url(#cg)" />
          <g fill="none" stroke="#f3f8ef" strokeWidth="3" opacity=".92">
            <rect x="70" y="30" width="260" height="440" />
            <line x1="102" y1="30" x2="102" y2="470" /><line x1="298" y1="30" x2="298" y2="470" />
            <line x1="102" y1="130" x2="298" y2="130" /><line x1="102" y1="370" x2="298" y2="370" />
            <line x1="200" y1="130" x2="200" y2="370" />
            <line x1="200" y1="30" x2="200" y2="40" /><line x1="200" y1="460" x2="200" y2="470" />
          </g>
          <rect x="56" y="244" width="288" height="12" fill="#06170f" opacity=".55" />
          <rect x="56" y="244" width="288" height="12" fill="url(#mesh)" />
          <rect x="56" y="242" width="288" height="3" fill="#fff" />
          <circle cx="56" cy="250" r="5" fill="#e8eef0" /><circle cx="344" cy="250" r="5" fill="#e8eef0" />
          <path d="M130 430 C150 300 250 210 262 150" stroke="#b4ef5f" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
          <circle cx="160" cy="418" r="9" fill="none" stroke="#b4ef5f" strokeWidth="2" opacity=".6" />
          <ellipse cx="272" cy="152" rx="20" ry="7" fill="#06170f" opacity=".45" />
          <g transform="translate(262,132)"><circle r="17" fill="url(#bl)" /><path d="M-15 -8Q0 0 -15 9M15 -8Q0 0 15 9" stroke="#fff" strokeWidth="2.4" fill="none" opacity=".9" /></g>
          <rect width="400" height="500" fill="url(#lt)" />
        </svg>
      </div>
      <div className="chip b"><small><span className="dot" />Private and group</small><b>Book online</b><small>Pick your coach and time</small></div>
      {trialPrice && <div className="chip a"><small>Trial session</small><b>RM{trialPrice} per person</b><small>Limited slots</small></div>}
    </div>
  );
}
