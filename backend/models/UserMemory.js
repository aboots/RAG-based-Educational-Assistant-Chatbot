// import mongoose from "mongoose";
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: false, // Make userId optional
            unique: true,
            sparse: true // Only enforce uniqueness if userId exists
        },
        memory: [{
            role: {
                type: String,
                enum: ['user', 'assistant', 'system'],
                required: true
            },
            content: {
                type: String,
                required: true
            },
            timestamp: {
                type: Date,
                default: Date.now
            }
        }]
    },
    {timestamps: true}
);

// Add compound index for better query performance
schema.index({ userId: 1, 'memory.timestamp': 1 });

const UserMemory = mongoose.model("userMemory", schema);
module.exports = UserMemory;
