"use client";

export default function LobbyView({ state, onCopy, onStartVoting, onStartGame }) {
  return (
    <div className="card">
      <div className="muted">Room code</div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="bigCode">{state.roomCode}</div>
        <button onClick={onCopy}>Copy</button>
      </div>

      <div className="muted" style={{ marginTop: 8 }}>
        Phase: {state.phase} | Round: {state.roundNumber}
      </div>

      <div style={{ marginTop: 10 }}>
        <div className="muted">Players</div>
        <div className="row" style={{ marginTop: 6 }}>
          {state.players.map((p) => (
            <div key={p.id} className="pill">
              {p.name} ({p.score}) {p.outThisRound ? "OUT" : ""}
            </div>
          ))}
        </div>
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button onClick={onStartVoting}>Start Voting (host)</button>
        <button onClick={onStartGame}>Start Round (host)</button>
      </div>

      <div className="muted" style={{ marginTop: 8 }}>
        Host only buttons. If host leaves, host passes to someone else automatically.
      </div>
    </div>
  );
}
