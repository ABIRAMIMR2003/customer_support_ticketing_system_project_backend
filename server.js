const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const connectDB = require("./src/config/db");

// Models
const Ticket = require("./src/models/Ticket");
const Chat = require("./src/models/Chat");

const app = express();
const server = http.createServer(app);

// 1. Database Connection
connectDB();

// 2. Middleware
app.use(cors());
app.use(express.json());

// 3. Socket Setup
const io = new Server(server, {
  pingTimeout: 5000,    
  pingInterval: 10000,  
  cors: {
    origin: "*", 
    methods: ["GET", "POST"]
  }
});

// 🟢 User Tracking Map
const onlineUsers = new Map(); 

// 4. Routes
app.use("/api/auth", require("./src/routes/userRoutes"));
app.use("/api/tickets", require("./src/routes/ticketRoutes"));

// 5. Chat History API
app.get("/api/chats/:room", async (req, res) => {
  try {
    const messages = await Chat.find({ room: req.params.room }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: "Error fetching history", error });
  }
});

// 6. Ticket GET API
app.get("/api/tickets/:id", async (req, res) => {
  try {
      const ticket = await Ticket.findById(req.params.id);
      if (!ticket) return res.status(404).json({ message: "Ticket not found" });
      res.json(ticket);
  } catch (err) {
      res.status(500).json({ message: "Server Error" });
  }
});

// 7. Ticket Update API
app.put("/api/tickets/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const updatedTicket = await Ticket.findByIdAndUpdate(
            id, 
            { status: status }, 
            { new: true }
        );

        if (!updatedTicket) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        io.to(id).emit("chat_ended", { room: id }); 
        res.json(updatedTicket);
    } catch (err) {
        console.error("DB Update Error:", err);
        res.status(500).json({ message: "Server Error" });
    }
});

// ================= SOCKET LOGIC =================
io.on("connection", (socket) => {
  console.log("New Connection Established:", socket.id);

  socket.on("join", (data) => {
    const { room, role, userId } = data;
    // Customer-ku userId illaena room (Ticket ID) thaan avunga Identity
    const finalUserId = userId || room; 

    socket.join(room);
    socket.userId = finalUserId; 
    socket.role = role;
    socket.room = room;

    if (role === "agent") {
      socket.join("support-global");
    }

    // 🟢 Step 1: Online list-la add pannu
    if (!onlineUsers.has(finalUserId)) {
        onlineUsers.set(finalUserId, new Set());
    }
    onlineUsers.get(finalUserId).add(socket.id);

    // 🟢 Step 2: ⚡ INSTANT BROADCAST
    // Ithu thaan main! Customer ulla vandha udane Agent dashboard-ku refresh pannaamaale signal anuppum.
    io.emit("user_status", { 
      userId: finalUserId, 
      status: "online", 
      role: role 
    });

    console.log(`${role} (${finalUserId}) joined. Status: ONLINE ✅`);

    // 🟢 Step 3: Sync for the person who joined
    if (role === "customer") {
      const isAgentOnline = onlineUsers.has("agent_user"); 
      socket.emit("user_status", { 
        userId: "agent_user", 
        status: isAgentOnline ? "online" : "offline", 
        role: "agent" 
      });
    }
  });

  socket.on("send_message", async (data) => {
    try {
      const { room, author, message, time, role } = data;
      const ticket = await Ticket.findById(room);
      if (ticket && ticket.status.toLowerCase() === "closed") return;

      const newMessage = new Chat({ author, room, message, time, role });
      await newMessage.save();

      io.to(room).emit("receive_message", data);

      if (role === "customer") {
        io.to("support-global").emit("receive_notification", { senderName: author, message: message, roomId: room });
      }
    } catch (error) {
      console.error("Socket Error:", error);
    }
  });

  // 🔵 MANUAL DISCONNECT
  socket.on("manual_disconnect", (data) => {
    const { userId } = data;
    if (userId && onlineUsers.has(userId)) {
      socket.disconnect(); 
    }
  });

  socket.on("end_chat_session", ({ room }) => {
    io.to(room).emit("chat_ended", { room });
  });

  // 🔴 DISCONNECT LOGIC (X-Button or Tab Close)
  socket.on("disconnect", () => {
    const userId = socket.userId;
    
    if (userId && onlineUsers.has(userId)) {
      const userSockets = onlineUsers.get(userId);
      userSockets.delete(socket.id); 

      // Ellaa tabs-um close aana mattum thaan "OFFLINE" broadcast pannu
      if (userSockets.size === 0) {
        onlineUsers.delete(userId);
        io.emit("user_status", { 
          userId: userId, 
          status: "offline", 
          role: socket.role 
        });
        console.log(`User ${userId} fully OFFLINE ❌`);
      }
    }
  });
});

// ✅ 🔄 PERIODIC SYNC 
// 5 seconds-ku oru vaati current online users list-ah sync pannum
setInterval(() => {
  onlineUsers.forEach((sockets, userId) => {
    io.emit("user_status", { userId, status: "online" });
  });
}, 5000);

const PORT = 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT} ✅`);
});