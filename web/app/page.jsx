import { SocketProvider } from "./components/SocketProvider";
import JoinCreate from "./components/JoinCreate";

export default function Home() {
  return (
    <SocketProvider>
      <h1>Quiz Night</h1>
      <JoinCreate />
      <div className="card muted">
        Rules: 4 choices. Skip costs -1. 50/50 once per game. Wrong answer = out for this round. Everyone returns next round.
      </div>
    </SocketProvider>
  );
}
