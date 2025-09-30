const BaseAdvisor = require('./BaseAdvisor');
const fs = require('fs');

class PromptAdvisor extends BaseAdvisor {
    async constructMessages(prompt, query) {
        return [
            { role: "system", content: prompt },
            ...this.chatHistory,
            { role: "user", content: query }
        ];
    }
}

module.exports = PromptAdvisor; 