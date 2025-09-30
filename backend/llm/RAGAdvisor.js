const BaseAdvisor = require('./BaseAdvisor');
const fs = require('fs');

const { exec } = require('child_process');
// retrieve chunks itself by running a python code

class RAGAdvisor extends RAGBaseAdvisor {

    async retrieveRelevantChunks(query) {
        return new Promise((resolve, reject) => {
            exec(`python3 llm/js_embedding.py "${query}"`, (error, stdout, stderr) => {
                if (error) {
                    console.error(`Error: ${error.message}`);
                    reject(new Error(this.direction === 'send' ? 
                        'خطا در بازیابی اطلاعات' : 
                        'Error retrieving information'));
                    return;
                }
                if (stderr) {
                    console.error(`stderr: ${stderr}`);
                    reject(new Error(this.direction === 'send' ? 
                        'خطا در پردازش اطلاعات' : 
                        'Error processing information'));
                    return;
                }
                try {
                    resolve(JSON.parse(stdout));
                } catch (parseError) {
                    console.error('Error parsing Python output:', parseError);
                    reject(new Error(this.direction === 'send' ? 
                        'خطا در تحلیل اطلاعات' : 
                        'Error parsing information'));
                }
            });
        });
    }
}

module.exports = RAGAdvisor; 