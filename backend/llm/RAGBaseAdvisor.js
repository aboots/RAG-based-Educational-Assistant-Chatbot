const BaseAdvisor = require('./BaseAdvisor');
const fs = require('fs');
const axios = require('axios');
require('dotenv').config();

class RAGBaseAdvisor extends BaseAdvisor {
    async constructMessages(prompt, query) {
        // Retrieve relevant chunks
        const relevantChunks = await this.retrieveRelevantChunks(query);

        // Save relevant chunks to a markdown file for debugging/logging
        const debugOutputPath = './data/debug/relevant_chunks.md';
        const debugContent = relevantChunks.map(chunk => 
            `## Chunk\nCountry: ${chunk.country}\nTitle: ${chunk.title}\nText: ${chunk.text}\nSimilarity: ${chunk.similarity}`
        ).join('\n---\n');
        
        try {
            // Ensure debug directory exists
            const dir = './data/debug';
            if (!fs.existsSync(dir)){
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(debugOutputPath, debugContent, 'utf8');
        } catch (error) {
            console.error('Error saving debug chunks:', error);
            // Continue execution even if saving fails
        }
    
        if (relevantChunks.length === 0) {
            throw new Error(this.direction === 'send' ? 
                "متاسفانه اطلاعات کافی برای پاسخگویی به سوال شما ندارم. لطفا سوال خود را به شکل دیگری بپرسید یا سوال دیگری مطرح کنید." :
                "I don't have enough information to answer your question. Please rephrase your question or ask something else.");
        }
    
        // Format the retrieved information (only title and text)
        const relevantInfo = relevantChunks.map(chunk => {
            // Ensure chunk has required properties
            if (!chunk.title && !chunk.text) {
                console.error('Invalid chunk format:', chunk);
                return '';
            }
            
            return this.direction === 'send' ?
                `کشور: ${chunk.country}\nعنوان: ${chunk.title}\nمتن: ${chunk.text}` :
                `Title: ${chunk.title}\nText: ${chunk.text}`;
        }).filter(info => info !== '').join("\n\n");

        if (process.env.AI_PROVIDER === 'GEMINI') {
            // For Gemini: Merge relevant info with the user query
            const infoPrefix = this.direction === 'send' ? 
                "اطلاعات و نتایج جست و جو مرتبط:\n\n" :
                "Relevant search results:\n\n";
            
            const combinedQuery = `${query}\n\n${infoPrefix}${relevantInfo}`;
            return [
                { role: "system", content: prompt },
                ...this.chatHistory,
                { role: "user", content: combinedQuery }
            ];
        } else {
            // For OpenAI: Keep the original format
            const systemInfoPrefix = this.direction === 'send' ? 
                "اطلاعات و نتایج جست و جو مرتبط با سوال کاربر:\n\n" :
                "Relevant search results for the user's question:\n\n";

            return [
                { role: "system", content: prompt },
                ...this.chatHistory,
                { role: "user", content: query },
                { role: "system", content: systemInfoPrefix + relevantInfo }
            ];
        }
    }

    async retrieveRelevantChunks(query) {
        throw new Error(this.direction === 'send' ? 
            'retrieveRelevantChunks باید توسط کلاس‌های فرزند پیاده‌سازی شود' :
            'retrieveRelevantChunks must be implemented by subclasses');
    }
} 

module.exports = RAGBaseAdvisor;
