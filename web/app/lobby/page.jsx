"use client";

import { useEffect, useMemo, useState } from "react";
import { SocketProvider, useSock } from "../components/SocketProvider";
import LobbyView from "../components/LobbyView";
import VoteView from "../components/VoteView";
import { useRouter } from "next/navigation";

function LobbyInner() {
  const { socket } = useSock();
  const router = useRouter();
  const [state, setState] = useState(null);
  const [voteState, setVoteState] = useState({ categories: [], votes: {} });

  const myId = socket?.id;

  useEffect(() => {
    if (!socket) return;

    const onRoom = (s) => setState({ ...s, meId: myId });
    const onVote = (v) => setVoteState(v);
    const onErr = (e) => alert(e.message || "Error");

    socket.on("room:state", onRoom);
    socket.on("vote:state", onVote);
    socket.on("room:error", onErr);
    socket.on("game:error", onErr);

    return () => {
      socket.off("room:state", onRoom);
      socket.off("vote:state", onVote);
      socket.off("room:error", onErr);
      socket.off("game:error", onErr);
    };
  }, [socket, myId]);

  const isHost = useMemo(() => state && myId && state.hostId === myId, [state, myId]);

  useEffect(() => {
    if (!socket) return;
    const code = sessionStorage.getItem("roomCode");
    const name = sessionStorage.getItem("playerName") || "Player";
    if (!code) return;

    if (!state) {
      socket.emit("room:join", { roomCode: code, name });
    }
  }, [socket, state]);

  if (!socket) return <div className="card">Connecting...</div>;
  if (!state) return <div className="card">Waiting for room state...</div>;

  return (
    <>
      <LobbyView
        state={state}
        onCopy={() => navigator.clipboard.writeText(state.roomCode)}
        onStartVoting={() => isHost && socket.emit("game:startVoting")}
        onStartGame={() => isHost && socket.emit("game:start")}
      />

      {state.phase === "voting" && (
        <VoteView
          categories={voteState.categories || []}
          votes={voteState.votes || {}}
          onVote={(cat) => socket.emit("vote:cast", { category: cat })}
        />
      )}

      <button
        onClick={() => router.push("/game")}
        style={{ marginTop: 10 }}
      >
        Go to Game Screen
      </button>
    </>
  );
}

export default function LobbyPage() {
  return (
    <SocketProvider>
      <LobbyInner />
    </SocketProvider>
  );
}
