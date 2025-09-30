const RAGBaseAdvisor = require('./RAGBaseAdvisor');
const fs = require('fs');
const axios = require('axios');
require('dotenv').config();
// use API for retrieve chunks

class RAGAdvisor2 extends RAGBaseAdvisor {
    async retrieveRelevantChunks(query) {
        try {
            const memory = this.chatHistory.slice(-6).map(item => item.content).join(' ');
            // console.log(memory)
            const response = await axios.post(`${process.env.QUERY_API_URL}/${this.direction}/query`, {
                query: query,
                reload: false,
                memory: memory
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'X-Token': process.env.RAG_API_TOKEN
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching relevant chunks:', error);
            throw new Error(this.direction === 'send' ? 
                'خطا در دریافت اطلاعات از سرور' : 
                'Error fetching information from server');
        }
    }
}

module.exports = RAGAdvisor2;