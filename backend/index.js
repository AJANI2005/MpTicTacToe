import express from "express";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});
// data
const users = [];
const matches = [];

// methods
const addUser = (user, socket) => {
  users.push(user);
  socket.emit("loggedIn", user);
  io.emit("users", users);
};

const removeUser = (id) => {
  const index = users.findIndex((user) => user.id === id);
  if (index !== -1) {
    return users.splice(index, 1)[0];
  }
  io.emit("users", users);
};
const removeMatch = (id) => {
  const index = matches.findIndex((match) => match.id === id);
  if (index !== -1) {
    return matches.splice(index, 1)[0];
  }
};

const sendInvite = (inviterID, inviteeID) => {
  io.to(inviteeID).emit("invite", inviterID);
};

// TicTacToe
const Game = (player1, player2) => {
  return {
    id: crypto.randomUUID(),
    player1: player1,
    player2: player2,
    board: [
      [null, null, null],
      [null, null, null],
      [null, null, null],
    ],
    turn: 0,
    gameOver: false,
    winner: null,
  };
};
const checkWin = (board) => {
  for (let i = 0; i < 3; i++) {
    if (board[i][0] === board[i][1] && board[i][1] === board[i][2]) {
      return board[i][0];
    }
  }
  for (let i = 0; i < 3; i++) {
    if (board[0][i] === board[1][i] && board[1][i] === board[2][i]) {
      return board[0][i];
    }
  }
  if (board[0][0] === board[1][1] && board[1][1] === board[2][2]) {
    return board[0][0];
  }
  if (board[0][2] === board[1][1] && board[1][1] === board[2][0]) {
    return board[0][2];
  }
  return null;
};

const createMatch = (player1ID, player2ID) => {
  const player1 = users.find((user) => user.id === player1ID);
  const player2 = users.find((user) => user.id === player2ID);
  const match = Game(player1, player2);
  matches.push(match);
  io.to(player1ID).emit("match", match);
  io.to(player2ID).emit("match", match);
};

io.on("connection", (socket) => {
  console.log("User Connected: ", socket.id);

  socket.on("login", (name) => {
    addUser({ name, id: socket.id }, socket);
  });

  socket.on("invitePlayer", (id) => {
    sendInvite(socket.id, id);
  });

  socket.on("acceptInvite", (id) => {
    createMatch(id, socket.id);
  });

  socket.on("clickCell", ({ matchID, row, col }) => {
    const match = matches.find((match) => match.id === matchID);
    if (!match) return;
    if (match.gameOver) return;

    // check if its the players turn
    if (match.turn === 0 && match.player1.id !== socket.id) return;
    if (match.turn === 1 && match.player2.id !== socket.id) return;
    // check if cell is empty
    if (match.board[row][col] !== null) return;
    // update board
    match.board[row][col] = match.turn === 0 ? "X" : "O";
    match.turn = match.turn === 0 ? 1 : 0;
    match.gameOver = checkWin(match.board);
    match.winner = match.gameOver
      ? match.turn === 0
        ? match.player1
        : match.player2
      : null;

    io.to(match.player1.id).emit("match", match);
    io.to(match.player2.id).emit("match", match);
  });

  socket.on("disconnect", () => {
    removeUser(socket.id);
    removeMatch(socket.id);
  });
});

server.listen(3000, () => {
  console.log("listening on *:3000");
});
