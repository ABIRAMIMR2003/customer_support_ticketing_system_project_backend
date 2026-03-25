const mongoose = require("mongoose");

const ChatSchema = new mongoose.Schema({
  author: { type: String, required: true },
  room: { type: String, required: true }, // Ticket ID or Room ID
  message: { type: String, required: true },
  role: { type: String, required: true }, // "agent" or "customer" (Intha field mukkiyam!)
  time: { type: String }, // WhatsApp style time (e.g., "10:30 AM")
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Chat", ChatSchema);