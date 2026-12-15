// Shown instantly while the next page loads, so taps feel immediate
export default function Loading() {
  return (
    <main className="band page" aria-busy="true"><div className="wrap">
      <div className="topbar-load" />
      <div className="skel" style={{ width: "40%", height: 44 }} />
      <div className="skel" style={{ width: "70%", height: 18, marginTop: 14 }} />
      <div className="grid" style={{ marginTop: 28 }}>{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 140 }} />)}</div>
    </div></main>
  );
}
