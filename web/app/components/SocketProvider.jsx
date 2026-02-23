"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";

const SocketCtx = createContext(null);

export function SocketProvider({ children }) {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;
    const s = io(url, { transports: ["websocket"] });
    setSocket(s);
    return () => s.disconnect();
  }, []);

  const value = useMemo(() => ({ socket }), [socket]);

  return <SocketCtx.Provider value={value}>{children}</SocketCtx.Provider>;
}

export function useSock() {
  return useContext(SocketCtx);
}
