const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbotController');

router.post('/', chatbotController.handleChat);
router.post('/history', chatbotController.getChatHistory);
router.delete('/', chatbotController.deleteChatHistory);

module.exports = router;
