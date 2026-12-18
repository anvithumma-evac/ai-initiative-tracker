// Shown while a page loads its data; the page fades in over it when ready (skeleton handoff).
export default function Loading() {
  return (
    <main className="shell skeleton" aria-busy="true" aria-label="Loading">
      <div className="sk" style={{ width: 120, height: 12, margin: "32px 0 16px" }} />
      <div className="sk" style={{ width: "min(520px, 90%)", height: 40, marginBottom: 16 }} />
      <div className="sk" style={{ width: "min(680px, 100%)", height: 16, marginBottom: 40 }} />
      <div className="grid">{[0, 1, 2].map((i) => <div key={i} className="sk" style={{ height: 132 }} />)}</div>
    </main>
  );
}
