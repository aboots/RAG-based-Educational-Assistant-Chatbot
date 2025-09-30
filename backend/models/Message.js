const mongoose = require('mongoose');

const schema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: false,
            index: true
        },
        question: {
            type: String,
            required: true
        },
        answer: {
            type: String,
            required: true
        },
        system_type: {
            type: String,
            enum: ['receive', 'send'],
            required: true
        },
        isDeleted: {
            type: Boolean,
            default: false
        }
    },
    {timestamps: true}
);

// Add compound index for better query performance
schema.index({ userId: 1, createdAt: -1 });

const Message = mongoose.model("chat-bot-message", schema);
module.exports = Message; 