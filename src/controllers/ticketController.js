const Ticket = require("../models/Ticket");

// Create Ticket
exports.createTicket = async (req,res)=>{
  try{
    const { name, title, description } = req.body;

    const ticket = new Ticket({
      name,
      title,
      description,
      status: "Open"
    });

    await ticket.save();

    res.status(201).json({
      message:"Ticket Created",
      ticket
    });

  }catch(err){
    res.status(500).json({ error:"Server Error" });
  }
};

// Get Tickets
exports.getTickets = async (req,res)=>{
  const tickets = await Ticket.find();
  res.json(tickets);
};