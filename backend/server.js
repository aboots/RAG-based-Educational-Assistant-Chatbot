const express = require("express");
const dotenv = require('dotenv');
const cors = require('cors');
const chatbotRoutes = require('./routes/chatbotRoutes');
// import mongoose from 'mongoose';
const mongoose = require('mongoose');

// Load environment variables
dotenv.config();

// Import models (this will register them with MongoDB)
require('./models/Message');

// Connect and verify MongoDB connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    // Ping the database
    await mongoose.connection.db.admin().ping();
    console.log('✅ MongoDB connected and pinged successfully');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1); // Exit process with failure
  }
};

// Call connectDB before setting up Express
connectDB().catch(console.error);

const app = express();

// Middleware
app.use(express.json());

// Test route
// app.get("/", (req, res) => {
//   return res.status(200).send({
//     message: "Hello World!",
//   });
// });

app.use(cors({
  //origin: ['http://localhost:8080', 'http://localhost:5173'], // Multiple origins
  // OR
  origin: process.env.NODE_ENV === 'production' 
    ? 'http://localhost:3007' 
    : ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:3007'],
  credentials: true
}));

// Chatbot routes
app.use('/chatbot', chatbotRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        success: false,
        error: 'Something went wrong!'
    });
});

const port = process.env.PORT;

app.listen(port, () => {
  console.log("Server is listening on port " + port);
});

module.exports = app;
