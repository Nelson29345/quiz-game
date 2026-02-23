"use client";

export default function Scoreboard({ players }) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return (
    <div className="card">
      <h2>Scoreboard</h2>
      {sorted.map((p) => (
        <div key={p.id} className="row" style={{ justifyContent: "space-between" }}>
          <div>{p.name}</div>
          <div>{p.score}</div>
        </div>
      ))}
    </div>
  );
}
