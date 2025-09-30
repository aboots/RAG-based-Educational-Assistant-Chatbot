require('dotenv').config();
const PromptAdvisor = require('../llm/PromptAdvisor');
const RAGAdvisor = require('../llm/RAGAdvisor2');
const Message = require('../models/Message');

const chatbotController = {
    async handleChat(req, res) {
        try {
            let advisor;
            const { message, userId, direction } = req.body;
            const baseFolder = direction === 'send' ? 'study-send.md' : 'study-receive.md';

            console.log("a new request for chat with bot");

            if (process.env.MODE === 'RAG') { 
                advisor = new RAGAdvisor(`./data/RAG-base/${baseFolder}`, direction);
            } else {
                advisor = new PromptAdvisor(`./data/prompt-base/${baseFolder}`, direction);
            }

            if (!message) {
                return res.status(400).json({
                    success: false,
                    error: direction === 'send' ? 'پیام الزامی است' : 'Message is required'
                });
            }

            const response = await advisor.getResponse(message, userId);
            
            return res.status(200).json({
                success: true,
                message: response
            });

        } catch (error) {
            console.error('Chatbot Error:', error);
            return res.status(500).json({
                success: false,
                error: this.direction === 'send' ? 'خطای داخلی سرور' : 'Internal server error'
            });
        }
    },

    async getChatHistory(req, res) {
        try {
            console.log("a new request for chat history");
            const { userId, direction } = req.body;
            console.log(userId)
            if (userId === "") {
                return res.status(200).json({
                    success: true,
                    history: []
                });
            }

            const messages = await Message.find({ 
                userId: userId,
                isDeleted: false, 
                system_type: direction, 
            })
            .sort({ createdAt: -1 })
            .limit(10);

            const history = messages.reverse().flatMap(msg => ([
                { role: "user", content: msg.question },
                { role: "assistant", content: msg.answer }
            ]));

            return res.status(200).json({
                success: true,
                history
            });
        } catch (error) {
            console.error('Error fetching chat history:', error);
            return res.status(500).json({
                success: false,
                error: this.direction === 'send' ? 'خطا در دریافت تاریخچه چت' : 'Error fetching chat history'
            });
        }
    },

    async deleteChatHistory(req, res) {
        try {
            const { userId, direction } = req.body;
            console.log("Request to delete chat history");

            if (userId === "") {
                return res.status(200).json({
                    success: true,
                    message: direction === 'send' ? 'تاریخچه چت با موفقیت حذف شد' : 'Chat history deleted successfully'
                });
            }

            // Soft delete all messages for the user
            await Message.updateMany(
                { userId: userId, system_type: direction },
                { isDeleted: true }
            );

            return res.status(200).json({
                success: true,
                message: direction === 'send' ? 'تاریخچه چت با موفقیت حذف شد' : 'Chat history deleted successfully'
            });
        } catch (error) {
            console.error('Error deleting chat history:', error);
            return res.status(500).json({
                success: false,
                error: direction === 'send' ? 'خطا در حذف تاریخچه چت' : 'Error deleting chat history'
            });
        }
    }
};

module.exports = chatbotController;
