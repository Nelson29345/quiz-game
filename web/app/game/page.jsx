"use client";

import { useEffect, useMemo, useState } from "react";
import { SocketProvider, useSock } from "../components/SocketProvider";
import QuestionView from "../components/QuestionView";
import Scoreboard from "../components/Scoreboard";

function GameInner() {
  const { socket } = useSock();
  const [room, setRoom] = useState(null);
  const [turn, setTurn] = useState(null);
  const [reveal, setReveal] = useState(null);
  const [removedIndexes, setRemovedIndexes] = useState([]);

  const myId = socket?.id;

  useEffect(() => {
    if (!socket) return;

    const onRoom = (s) => setRoom(s);
    const onTurn = (t) => {
      setTurn(t);
      setReveal(null);
      setRemovedIndexes([]);
    };
    const onReveal = (r) => setReveal(r);
    const onFifty = (r) => setRemovedIndexes(r.removedIndexes || []);
    const onErr = (e) => alert(e.message || "Error");

    socket.on("room:state", onRoom);
    socket.on("game:turn", onTurn);
    socket.on("game:reveal", onReveal);
    socket.on("game:fiftyResult", onFifty);
    socket.on("game:error", onErr);

    return () => {
      socket.off("room:state", onRoom);
      socket.off("game:turn", onTurn);
      socket.off("game:reveal", onReveal);
      socket.off("game:fiftyResult", onFifty);
      socket.off("game:error", onErr);
    };
  }, [socket]);

  useEffect(() => {
    if (!socket) return;
    const code = sessionStorage.getItem("roomCode");
    const name = sessionStorage.getItem("playerName") || "Player";
    if (!code) return;
    if (!room) socket.emit("room:join", { roomCode: code, name });
  }, [socket, room]);

  const myTurn = useMemo(() => turn?.playerId && myId && turn.playerId === myId, [turn, myId]);

  const revealed = !!reveal;

  return (
    <div>
      <h1>Game</h1>

      {room && (
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>Room: {room.roomCode}</div>
            <div>Round: {room.roundNumber}</div>
            <div>Phase: {room.phase}</div>
          </div>
          <div className="muted">Category: {room.category || "not picked yet"}</div>
        </div>
      )}

      <QuestionView
        myTurn={myTurn}
        question={turn?.question}
        revealed={revealed}
        removedIndexes={removedIndexes}
        onAnswer={(idx) => socket.emit("turn:answer", { answerIndex: idx })}
        onSkip={() => socket.emit("turn:skip")}
        onFifty={() => socket.emit("turn:fifty")}
      />

      {reveal && (
        <div className="card">
          <div>Correct answer: {reveal.correctIndex + 1}</div>
          <div className="muted">
            {reveal.skipped ? "Skipped (-1 point)" : (reveal.correct ? "Correct (+1)" : "Wrong (OUT this round)")}
          </div>
        </div>
      )}

      {room?.players && <Scoreboard players={room.players} />}
    </div>
  );
}

export default function GamePage() {
  return (
    <SocketProvider>
      <GameInner />
    </SocketProvider>
  );
}
