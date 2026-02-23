"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSock } from "./SocketProvider";

export default function JoinCreate() {
  const { socket } = useSock();
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [creating, setCreating] = useState(false);

  function goLobby(code) {
    if (!code) return;
    sessionStorage.setItem("roomCode", code);
    sessionStorage.setItem("playerName", name);
    router.push("/lobby");
  }

  useEffect(() => {
    if (!socket) return;

    const onRoom = (state) => {
      if (!creating) return;
      if (state?.hostId === socket.id && state?.roomCode) {
        setCreating(false);
        goLobby(state.roomCode);
      }
    };

    const onRoomErr = () => setCreating(false);

    socket.on("room:state", onRoom);
    socket.on("room:error", onRoomErr);
    return () => {
      socket.off("room:state", onRoom);
      socket.off("room:error", onRoomErr);
    };
  }, [socket, creating]);

  return (
    <div className="card">
      <div className="row">
        <div style={{ flex: 1 }}>
          <div className="muted">Name</div>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="James" />
        </div>
      </div>

      <div className="row" style={{ marginTop: 10 }}>
        <button
          onClick={() => {
            if (!socket) return;
            setCreating(true);
            socket.emit("room:create", { name });
          }}
        >
          Create Room
        </button>

        <div style={{ flex: 1 }}>
          <input
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="Room code"
          />
        </div>
        <button
          onClick={() => {
            if (!socket) return;
            socket.emit("room:join", { roomCode, name });
            goLobby(roomCode.toUpperCase().trim());
          }}
        >
          Join Room
        </button>
      </div>

      <div className="muted" style={{ marginTop: 10 }}>
        Tip: host creates room, everyone else joins with the 6-letter code.
      </div>
    </div>
  );
}
