const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const mysql = require("mysql2");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "http://localhost:3000", methods: ["GET", "POST"] }
});

// MySQL connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",          // replace with your MySQL user
  password: "Root123@",  // replace with your MySQL password
  database: "chat_app"
});

db.connect((err) => {
  if (err) {
    console.error("DB connection error:", err);
    return;
  }
  console.log("✅ Connected to MySQL");
});

// Store online users
let onlineUsers = {};

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  const username = "User_" + socket.id.slice(0, 4);
  onlineUsers[socket.id] = username;

  // Send online users
  io.emit("online_users", Object.values(onlineUsers));

  // Send chat history
  db.query("SELECT * FROM messages ORDER BY created_at ASC", (err, results) => {
    if (err) return console.error(err);
    socket.emit("chat_history", results.map(msg => ({ user: msg.username, text: msg.text })));
  });

  // Handle incoming messages
  socket.on("send_message", (text) => {
    const msg = { user: username, text };
    io.emit("receive_message", msg); // broadcast to all

    // Save to MySQL
    db.query(
      "INSERT INTO messages (username, text) VALUES (?, ?)",
      [username, text],
      (err) => {
        if (err) console.error("DB insert error:", err);
      }
    );
  });

  // Typing indicator
  socket.on("typing", () => socket.broadcast.emit("show_typing", username));
  socket.on("stop_typing", () => socket.broadcast.emit("hide_typing", username));

  // Disconnect
  socket.on("disconnect", () => {
    delete onlineUsers[socket.id];
    io.emit("online_users", Object.values(onlineUsers));
    console.log("User disconnected:", socket.id);
  });
});

server.listen(5000, () => console.log("✅ Server running on http://localhost:5000"));
