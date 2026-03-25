const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  status: {
    type: String,
    default: "Open"   // 👈 automatic save agum
  },
messages: {
  type: Array,
  default: []
}
});

module.exports = mongoose.model("Ticket", ticketSchema);