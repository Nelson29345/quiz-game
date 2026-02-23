"use client";

export default function VoteView({ categories, votes, onVote }) {
  const counts = {};
  for (const pid of Object.keys(votes || {})) {
    const cat = votes[pid];
    counts[cat] = (counts[cat] || 0) + 1;
  }

  return (
    <div className="card">
      <h2>Vote category</h2>
      <div className="grid2">
        {categories.map((c) => (
          <button key={c} className="choice" onClick={() => onVote(c)}>
            {c} ({counts[c] || 0})
          </button>
        ))}
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        Highest votes wins. Ties pick randomly.
      </div>
    </div>
  );
}
