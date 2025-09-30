require('dotenv').config();
const { OpenAI } = require('openai');
const fs = require('fs');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const Message = require('../models/Message');


class BaseAdvisor {
    constructor(promptPath, direction) {
        this.chatHistory = [];
        this.promptPath = promptPath;
        this.direction = direction;

        this.systemPrompt = fs.readFileSync(this.promptPath, 'utf8');
        
        // If using Gemini, reinitialize the client with the system prompt
        
        if (process.env.AI_PROVIDER === 'GEMINI') {
            this.aiClient = new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
                model: "gemini-1.5-flash", 
                systemInstruction: this.systemPrompt
            });
        } else {
            this.aiClient = new OpenAI({
                apiKey: process.env.OPENAI_API_KEY,
            });
        }
    }

    async generateGeminiResponse(messages) {
        // Skip the first system message and convert roles for remaining messages
        const history = messages.slice(1).map(msg => ({
            role: msg.role === 'assistant' ? 'model' : msg.role,
            parts: [{ text: msg.content }]
        }));
        
        const chat = this.aiClient.startChat({ history });
        const result = await chat.sendMessage(messages[messages.length - 1].content);
        return result.response.text();
    }

    async generateOpenAIResponse(messages, jsonOutput = false, temperature = 0.05) {
        const options = {
            messages: messages,
            model: "gpt-4o-mini",
            temperature: temperature,
        };
    
        if (jsonOutput) {
            options.response_format = { type: "json_object" };
        }
    
        const chatCompletion = await this.aiClient.chat.completions.create(options);
        return chatCompletion.choices[0].message.content;
    }

    async generateAIResponse(messages, jsonOutput = false, temperature = 0.05) {
        return process.env.AI_PROVIDER === 'GEMINI' 
            ? this.generateGeminiResponse(messages)
            : this.generateOpenAIResponse(messages, jsonOutput, temperature);
    }

    async loadChatHistory(userId) {
        if (userId === "") {
            this.chatHistory = [];
            return;
        }

        try {
            const messages = await Message.find({ 
                userId: userId,
                system_type: this.direction,
                isDeleted: false 
            })
            .sort({ createdAt: -1 })
            .limit(10);
            
            this.chatHistory = messages.reverse().flatMap(msg => ([
                { role: "user", content: msg.question },
                { role: "assistant", content: msg.answer }
            ]));
        } catch (error) {
            console.error('Error loading chat history:', error);
            this.chatHistory = [];
        }
    }

    async saveChatHistory(userId, question, answer) {
        try {
            await Message.create({
                userId,
                question,
                answer,
                system_type: this.direction
            });
        } catch (error) {
            console.error('Error saving chat history:', error);
        }
    }

    // Abstract method to be implemented by child classes
    async getResponse(query, userId, temperature = 0.05) {
        await this.loadChatHistory(userId);
        const prompt = fs.readFileSync(this.promptPath, 'utf8');
    
        try {
            const messages = await this.constructMessages(prompt, query);
            const response = await this.generateAIResponse(messages, false, temperature);
            this.updateChatHistory(query, response);
            await this.saveChatHistory(userId, query, response);
            return response;
        } catch (error) {
            if (error.message.includes("متاسفانه اطلاعات کافی") || 
                error.message.includes("Information not available")) {
                return error.message;
            }
            throw new Error(this.direction === 'send' ? 
                'خطای سیستم. لطفا دوباره تلاش کنید' : 
                'System error. Please try again');
        }
    }

    // Template method to be implemented by subclasses
    async constructMessages(prompt, query) {
        throw new Error('constructMessages must be implemented by subclasses');
    }

    // Common method for updating chat history
    updateChatHistory(query, response) {
        this.chatHistory.push({ role: "user", content: query });
        this.chatHistory.push({ role: "assistant", content: response });
    }
}

module.exports = BaseAdvisor; 