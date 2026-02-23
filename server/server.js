import express from "express";
import cors from "cors";
import http from "node:http";
import { Server } from "socket.io";
import { generateQuestions } from "./openaiQuestions.js";

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true, credentials: true } });

const rooms = new Map();

const CATEGORIES = [
  "League",
  "League - Guess the Champ",
  "VALORANT",
  "RuneScape",
  "World of Warcraft",
  "Gaming History",
  "History"
];

function generateRoomCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function safeRoom(room) {
  return {
    roomCode: room.code,
    hostId: room.hostId,
    phase: room.phase,
    roundNumber: room.roundNumber,
    category: room.category,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      outThisRound: p.outThisRound,
      usedFifty: p.usedFifty
    })),
    votes: Object.fromEntries(room.votes.entries()),
    currentTurnPlayerId: room.current?.playerId || null
  };
}

function publicQuestion(q) {
  return {
    id: q.id,
    category: q.category,
    type: q.type,
    question: q.question,
    choices: q.choices,
    imageKey: q.imageKey ?? null
  };
}

function getAlivePlayerIds(room) {
  return [...room.players.values()].filter((p) => !p.outThisRound).map((p) => p.id);
}

function randomizeTurnOrder(room) {
  room.turnOrder = [...room.players.keys()].sort(() => Math.random() - 0.5);
  room.turnIndex = -1;
}

function nextAlivePlayer(room) {
  const ids = room.turnOrder;
  if (!ids.length) return null;

  for (let tries = 0; tries < ids.length; tries++) {
    room.turnIndex = (room.turnIndex + 1) % ids.length;
    const pid = ids[room.turnIndex];
    const p = room.players.get(pid);
    if (p && !p.outThisRound) return pid;
  }
  return null;
}

async function ensureDeck(room) {
  if (room.deck.length >= 10) return;

  const batch = await generateQuestions({
    category: room.category,
    count: 20,
    difficulty: "mixed"
  });

  room.deck.push(...batch);
}

async function startVoting(room) {
  room.phase = "voting";
  room.votes.clear();

  io.to(room.code).emit("vote:state", {
    categories: CATEGORIES,
    votes: Object.fromEntries(room.votes.entries())
  });

  io.to(room.code).emit("room:state", safeRoom(room));
}

function pickVotedCategory(room) {
  const tally = new Map();
  for (const cat of room.votes.values()) {
    tally.set(cat, (tally.get(cat) ?? 0) + 1);
  }

  let best = 0;
  let bestCats = [];
  for (const c of CATEGORIES) {
    const n = tally.get(c) ?? 0;
    if (n > best) {
      best = n;
      bestCats = [c];
    } else if (n === best && n > 0) {
      bestCats.push(c);
    }
  }

  if (!bestCats.length) return "Gaming History";
  return bestCats[Math.floor(Math.random() * bestCats.length)];
}

async function startRound(room) {
  room.phase = "playing";
  room.roundNumber += 1;

  for (const p of room.players.values()) p.outThisRound = false;

  room.category = pickVotedCategory(room);
  room.deck = [];
  room.current = null;

  randomizeTurnOrder(room);

  const initial = await generateQuestions({
    category: room.category,
    count: 30,
    difficulty: "mixed"
  });
  room.deck.push(...initial);

  io.to(room.code).emit("game:roundStart", {
    roundNumber: room.roundNumber,
    category: room.category
  });

  io.to(room.code).emit("room:state", safeRoom(room));

  await advanceTurn(room);
}

async function endRound(room) {
  room.phase = "roundEnd";
  room.current = null;

  io.to(room.code).emit("game:roundEnd", {
    roundNumber: room.roundNumber,
    scores: [...room.players.values()].map((p) => ({ id: p.id, name: p.name, score: p.score }))
  });

  io.to(room.code).emit("room:state", safeRoom(room));

  await startVoting(room);
}

async function advanceTurn(room) {
  const alive = getAlivePlayerIds(room);
  if (alive.length <= 1) {
    await endRound(room);
    return;
  }

  await ensureDeck(room);

  const nextId = nextAlivePlayer(room);
  if (!nextId) {
    await endRound(room);
    return;
  }

  const q = room.deck.shift();
  room.current = { playerId: nextId, question: q };

  io.to(room.code).emit("game:turn", {
    playerId: nextId,
    question: publicQuestion(q)
  });

  io.to(room.code).emit("room:state", safeRoom(room));
}

io.on("connection", (socket) => {
  socket.on("room:create", ({ name }) => {
    let code = generateRoomCode();
    while (rooms.has(code)) code = generateRoomCode();

    const room = {
      code,
      hostId: socket.id,
      phase: "lobby",
      roundNumber: 0,
      category: null,
      players: new Map(),
      votes: new Map(),
      deck: [],
      turnOrder: [],
      turnIndex: -1,
      current: null
    };

    rooms.set(code, room);
    socket.join(code);

    room.players.set(socket.id, {
      id: socket.id,
      name: (name || "Player").slice(0, 24),
      score: 0,
      outThisRound: false,
      usedFifty: false
    });

    io.to(code).emit("room:state", safeRoom(room));
  });

  socket.on("room:join", ({ roomCode, name }) => {
    const code = String(roomCode || "").toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      socket.emit("room:error", { message: "Room not found" });
      return;
    }

    socket.join(code);

    room.players.set(socket.id, {
      id: socket.id,
      name: (name || "Player").slice(0, 24),
      score: 0,
      outThisRound: false,
      usedFifty: false
    });

    io.to(code).emit("room:state", safeRoom(room));
  });

  socket.on("vote:cast", ({ category }) => {
    const code = [...socket.rooms].find((r) => r !== socket.id);
    if (!code) return;

    const room = rooms.get(code);
    if (!room) return;
    if (room.phase !== "voting" && room.phase !== "lobby" && room.phase !== "roundEnd") return;
    if (!CATEGORIES.includes(category)) return;

    room.votes.set(socket.id, category);

    io.to(code).emit("vote:state", {
      categories: CATEGORIES,
      votes: Object.fromEntries(room.votes.entries())
    });

    io.to(code).emit("room:state", safeRoom(room));
  });

  socket.on("game:startVoting", async () => {
    const code = [...socket.rooms].find((r) => r !== socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    if (socket.id !== room.hostId) return;

    await startVoting(room);
  });

  socket.on("game:start", async () => {
    const code = [...socket.rooms].find((r) => r !== socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    if (socket.id !== room.hostId) return;

    await startRound(room);
  });

  socket.on("turn:skip", async () => {
    const code = [...socket.rooms].find((r) => r !== socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || !room.current) return;

    const { playerId, question } = room.current;
    if (socket.id !== playerId) return;

    const p = room.players.get(playerId);
    p.score -= 1;

    io.to(code).emit("game:reveal", {
      correctIndex: question.answerIndex,
      correct: null,
      skipped: true,
      playerId,
      scores: [...room.players.values()].map((x) => ({ id: x.id, name: x.name, score: x.score })),
      eliminated: [...room.players.values()].filter((x) => x.outThisRound).map((x) => x.id)
    });

    await advanceTurn(room);
  });

  socket.on("turn:answer", async ({ answerIndex }) => {
    const code = [...socket.rooms].find((r) => r !== socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || !room.current) return;

    const { playerId, question } = room.current;
    if (socket.id !== playerId) return;

    const p = room.players.get(playerId);
    const correct = Number(answerIndex) === question.answerIndex;

    if (correct) p.score += 1;
    else p.outThisRound = true;

    io.to(code).emit("game:reveal", {
      correctIndex: question.answerIndex,
      correct,
      skipped: false,
      playerId,
      scores: [...room.players.values()].map((x) => ({ id: x.id, name: x.name, score: x.score })),
      eliminated: [...room.players.values()].filter((x) => x.outThisRound).map((x) => x.id)
    });

    await advanceTurn(room);
  });

  socket.on("turn:fifty", () => {
    const code = [...socket.rooms].find((r) => r !== socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || !room.current) return;

    const { playerId, question } = room.current;
    if (socket.id !== playerId) return;

    const p = room.players.get(playerId);
    if (p.usedFifty) {
      socket.emit("game:error", { message: "You already used 50/50 this game." });
      return;
    }
    p.usedFifty = true;

    const wrong = [0, 1, 2, 3].filter((i) => i !== question.answerIndex);
    wrong.sort(() => Math.random() - 0.5);
    const removedIndexes = wrong.slice(0, 2);

    socket.emit("game:fiftyResult", { removedIndexes });
    io.to(code).emit("room:state", safeRoom(room));
  });

  socket.on("disconnect", () => {
    for (const room of rooms.values()) {
      if (room.players.has(socket.id)) {
        room.players.delete(socket.id);
        room.votes.delete(socket.id);

        if (room.hostId === socket.id) {
          room.hostId = room.players.keys().next().value || null;
        }

        io.to(room.code).emit("room:state", safeRoom(room));

        if (room.players.size === 0) rooms.delete(room.code);
      }
    }
  });
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log("Backend listening on", PORT));
